import { describe, expect, it } from 'vitest';
import { DEFAULT_GREMLINS, MockBackend, VirtualScheduler } from '../../packages/engine/src/index';
import type { ChallengeId, TimelineEvent } from '../../packages/engine/src/types';

function fixture(challengeId: ChallengeId, seed = '42') {
  const scheduler = new VirtualScheduler();
  const events: TimelineEvent[] = [];
  const backend = new MockBackend({
    challengeId,
    seed,
    gremlins: { ...DEFAULT_GREMLINS },
    scheduler,
    record: (lane, label, detail, status = 'info') => {
      const event: TimelineEvent = {
        id: String(events.length + 1),
        time: scheduler.now,
        lane,
        label,
        detail,
        status,
      };
      events.push(event);
      return event;
    },
  });
  return { backend, scheduler, events };
}
async function request(state: ReturnType<typeof fixture>, path: string, init?: RequestInit) {
  const pending = state.backend.fetch(path, init).then(
    (response) => ({ response, error: null as Error | null }),
    (error) => ({ response: null as Response | null, error: error as Error }),
  );
  await state.scheduler.advanceBy(2000);
  return pending;
}
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

describe('mock transport and storage semantics', () => {
  it('reports a failed echo and permits recovery on the same contract', async () => {
    const state = fixture('echo');
    const first = await request(state, '/api/echo', post({ message: 'hello' }));
    expect(first.response?.status).toBe(503);
    const second = await request(state, '/api/echo', post({ message: 'hello' }));
    expect(await second.response?.json()).toEqual({ message: 'hello' });
  });
  it('commits before a lost payment response and reconciles by idempotency key', async () => {
    const state = fixture('once-only');
    const initial = await request(state, '/api/charges', post({ amount: 10, key: 'intent-1' }));
    expect(initial.error?.name).toBe('TimeoutError');
    expect(state.backend.charges).toHaveLength(1);
    const retry = await request(state, '/api/charges', post({ amount: 10, key: 'intent-1' }));
    expect(retry.response?.ok).toBe(true);
    const lookup = await request(state, '/api/charges?key=intent-1');
    expect((await lookup.response?.json()).charges).toHaveLength(1);
    expect(state.backend.charges).toHaveLength(1);
  });
  it('demonstrates why generating a new key for a retry creates a duplicate', async () => {
    const state = fixture('once-only');
    await request(state, '/api/charges', post({ amount: 10, key: 'first' }));
    await request(state, '/api/charges', post({ amount: 10, key: 'wrong-retry' }));
    expect(state.backend.charges).toHaveLength(2);
  });
  it('cancels an in-flight request and records the cancellation', async () => {
    const state = fixture('last-word');
    const controller = new AbortController();
    const pending = state.backend
      .fetch('/api/search?q=old', { signal: controller.signal })
      .catch((error) => error);
    controller.abort();
    await state.scheduler.advanceBy(2000);
    expect((await pending).name).toBe('AbortError');
    expect(state.events.some((event) => event.label === 'Request cancelled')).toBe(true);
  });
  it('forces old queries behind newer queries with a repeatable schedule', async () => {
    const run = async () => {
      const state = fixture('last-word', 'replay-seed');
      const pending = [
        state.backend.fetch('/api/search?q=g'),
        state.backend.fetch('/api/search?q=glitch'),
      ];
      await state.scheduler.advanceBy(3000);
      await Promise.all(pending);
      return state.events
        .filter((event) => event.status === 'success')
        .map((event) => [event.label, event.time]);
    };
    const first = await run();
    expect(first).toEqual(await run());
    expect(first[0][0]).toBe('200 GET /api/search?q=glitch');
  });
  it('rejects optimistic writes without mutating their accepted baseline', async () => {
    const state = fixture('leap-of-faith');
    const like = await request(state, '/api/like', post({ liked: true }));
    const order = await request(state, '/api/order', post({ ids: ['gamma', 'alpha', 'beta'] }));
    expect(like.response?.status).toBe(503);
    expect(order.response?.status).toBe(503);
    expect(state.backend.state).toEqual({ liked: false, order: ['alpha', 'beta', 'gamma'] });
  });
  it('deduplicates shared operations while preserving concurrent peer actions', async () => {
    const state = fixture('gossip-tabs');
    const operation = { id: 'local-1', kind: 'increment' };
    await request(state, '/api/shared', post({ operation }));
    await request(state, '/api/shared', post({ operation }));
    state.backend.remoteShared({ id: 'remote-1', kind: 'increment' });
    expect(state.backend.shared.size).toBe(2);
  });
  it('preserves the current note in a conflict response', async () => {
    const state = fixture('tunnel-mode');
    state.backend.remoteNote('remote edit');
    const reply = await request(state, '/api/note', {
      method: 'PUT',
      body: JSON.stringify({ text: 'local edit', baseVersion: 1, operationId: 'local-1' }),
    });
    expect(reply.response?.status).toBe(409);
    expect(await reply.response?.json()).toEqual({
      text: 'remote edit',
      version: 2,
      error: 'conflict',
    });
    expect(state.backend.note.text).toBe('remote edit');
  });
  it('makes note retries idempotent after an accepted write', async () => {
    const state = fixture('tunnel-mode');
    const options = {
      method: 'PUT',
      body: JSON.stringify({ text: 'saved', baseVersion: 1, operationId: 'same-id' }),
    };
    await request(state, '/api/note', options);
    await request(state, '/api/note', options);
    expect(state.backend.note).toEqual({ text: 'saved', version: 2 });
  });
  it('backfills only published feed events after a cursor', async () => {
    const state = fixture('the-firehose');
    state.backend.publishFeed(5);
    const reply = await request(state, '/api/feed?after=3');
    expect(
      (await reply.response?.json()).messages.map((item: { seq: number }) => item.seq),
    ).toEqual([4, 5]);
  });
  it('makes a retried board operation idempotent and retains teammate work', async () => {
    const state = fixture('all-together-now');
    const operation = { id: 'op-1', kind: 'add', taskId: 'new', title: 'Local task' };
    await request(state, '/api/board/operations', post(operation));
    state.backend.remoteBoard({ id: 'remote-op', kind: 'toggle', taskId: 'harness', done: true });
    await request(state, '/api/board/operations', post(operation));
    expect(state.backend.board.tasks.filter((task) => task.id === 'new')).toHaveLength(1);
    expect(state.backend.board.tasks.find((task) => task.id === 'harness')?.done).toBe(true);
  });
  it('still injects an ambiguous board success after an earlier offline attempt', async () => {
    const state = fixture('all-together-now');
    const operation = {
      id: 'offline-op',
      kind: 'add',
      taskId: 'offline-task',
      title: 'Keep this intent',
    };
    state.backend.setOnline(false);
    expect((await request(state, '/api/board/operations', post(operation))).error?.name).toBe(
      'TypeError',
    );
    expect(state.backend.board.tasks.some((task) => task.id === 'offline-task')).toBe(false);
    state.backend.setOnline(true);
    const accepted = await request(state, '/api/board/operations', post(operation));
    expect(accepted.error?.name).toBe('TimeoutError');
    expect(state.backend.board.tasks.filter((task) => task.id === 'offline-task')).toHaveLength(1);
    expect(state.events.some((event) => event.label === 'Reply timed out after commit')).toBe(true);
  });
  it('rejects non-mock network paths', async () => {
    const state = fixture('echo');
    await expect(state.backend.fetch('https://outside.invalid/collect')).rejects.toThrow(
      'Outside network access',
    );
  });
  it('replays the same seeded payment schedules across 1,000 seeds', async () => {
    for (let seed = 0; seed < 1000; seed++) {
      const one = fixture('once-only', String(seed));
      const two = fixture('once-only', String(seed));
      for (const state of [one, two]) {
        await request(state, '/api/charges', post({ key: 'intent', amount: 10 }));
        await request(state, '/api/charges', post({ key: 'intent', amount: 10 }));
        expect(state.backend.charges).toHaveLength(1);
      }
      expect(one.events.map((event) => [event.time, event.label, event.status])).toEqual(
        two.events.map((event) => [event.time, event.label, event.status]),
      );
    }
  }, 20000);
});
