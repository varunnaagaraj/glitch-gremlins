import { SeededRandom } from './random';
import { VirtualScheduler } from './scheduler';
import type {
  BoardOperation,
  BoardTask,
  ChallengeId,
  Charge,
  EventLane,
  FeedMessage,
  Gremlins,
  SharedOperation,
  TimelineEvent,
} from './types';

export type RecordEvent = (
  lane: EventLane,
  label: string,
  detail?: string,
  status?: TimelineEvent['status'],
) => TimelineEvent;
type Reply = { status?: number; body: unknown; timeout?: boolean };
export class MockBackend {
  readonly scheduler: VirtualScheduler;
  readonly random: SeededRandom;
  readonly challengeId: ChallengeId;
  gremlins: Gremlins;
  online = true;
  requests = 0;
  delivered = 0;
  faults = 0;
  duplicateMessages = 0;
  readonly charges: Charge[] = [];
  readonly shared = new Map<string, SharedOperation>();
  readonly acceptedBoardOperations = new Map<string, BoardOperation>();
  readonly storage = new Map<string, string>();
  state = { liked: false, order: ['alpha', 'beta', 'gamma'] };
  note = { text: 'A small thought.', version: 1 };
  board = {
    tasks: [
      { id: 'harness', title: 'Ship the gremlin harness', done: false, version: 1 },
      { id: 'replay', title: 'Write replay notes', done: false, version: 1 },
    ] as BoardTask[],
    revision: 1,
  };
  readonly feed: FeedMessage[] = Array.from({ length: 12 }, (_, index) => ({
    id: `event-${index + 1}`,
    seq: index + 1,
    text: `Gremlin event ${index + 1}`,
  }));
  feedPublished = 0;
  onBroadcast: (channel: string, data: unknown) => void = () => {};
  onStream: (stream: string, data: unknown) => void = () => {};
  private attempts = new Map<string, number>();
  private noteOperations = new Set<string>();
  private aborted = 0;
  private boardTimeoutDelivered = false;

  constructor(options: {
    challengeId: ChallengeId;
    seed: string;
    gremlins: Gremlins;
    scheduler: VirtualScheduler;
    record: RecordEvent;
  }) {
    this.challengeId = options.challengeId;
    this.random = new SeededRandom(options.seed);
    this.gremlins = { ...options.gremlins };
    this.scheduler = options.scheduler;
    this.record = options.record;
  }
  readonly record: RecordEvent;

  setOnline(online: boolean): void {
    if (this.online === online) return;
    this.online = online;
    this.record(
      'network',
      online ? 'Connection restored' : 'Connection lost',
      online ? 'Queued work may now be retried.' : 'Requests fail until the connection returns.',
      online ? 'success' : 'error',
    );
  }

  remoteShared(operation: SharedOperation): void {
    this.shared.set(operation.id, operation);
    this.record('user', 'A simulated peer acts', JSON.stringify(operation), 'info');
    this.onBroadcast('gg-tabs', operation);
  }

  remoteNote(text = 'A teammate’s idea.'): void {
    this.note = { text, version: this.note.version + 1 };
    this.record(
      'network',
      'A peer edits the note',
      `Server version ${this.note.version}: ${text}`,
      'info',
    );
  }

  remoteBoard(operation: BoardOperation): void {
    this.applyBoard(operation);
    this.record('user', 'A simulated teammate edits the board', JSON.stringify(operation), 'info');
    this.onBroadcast('gg-board', { type: 'invalidate' });
    this.onStream('/board', { type: 'invalidate' });
  }

  publishFeed(sequence: number): void {
    this.feedPublished = Math.max(this.feedPublished, sequence);
    const item = this.feed[sequence - 1];
    if (item) this.onStream('/stream', item);
  }

  async fetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
    let source: string;
    let method = (init.method ?? 'GET').toUpperCase();
    let rawBody = init.body;
    let signal = init.signal;
    let headers = new Headers(init.headers);
    if (typeof Request !== 'undefined' && input instanceof Request) {
      source = input.url;
      method = (init.method ?? input.method).toUpperCase();
      signal = init.signal ?? input.signal;
      headers = new Headers(init.headers ?? input.headers);
      if (rawBody === undefined && method !== 'GET' && method !== 'HEAD')
        rawBody = await input.text();
    } else source = String(input);
    const url = new URL(source, 'https://glitch-gremlins.invalid');
    const path = url.pathname;
    if (!path.startsWith('/api/'))
      throw new TypeError(
        'Outside network access is disabled. Use the documented /api/ mock endpoints.',
      );
    if (signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');
    let body: Record<string, unknown> = {};
    if (rawBody !== undefined && rawBody !== null && rawBody !== '') {
      try {
        body = typeof rawBody === 'string' ? JSON.parse(rawBody) : {};
      } catch {
        return this.json({ error: 'The mock API expects a JSON request body.' }, 400);
      }
    }
    if (path === '/api/charges' && !body.key && headers.has('Idempotency-Key'))
      body.key = headers.get('Idempotency-Key')!;
    const sequence = ++this.requests;
    const key = `${method} ${path}`;
    const attempt = (this.attempts.get(key) ?? 0) + 1;
    this.attempts.set(key, attempt);
    const label = `${method} ${path}${url.search}`;
    this.record(
      'network',
      label,
      `Request #${sequence}${method === 'GET' ? '' : ` · ${JSON.stringify(body)}`}`,
      'pending',
    );
    const delay = this.requestDelay(path, url, sequence);
    return new Promise<Response>((resolve, reject) => {
      let settled = false;
      const abort = () => {
        if (settled) return;
        settled = true;
        this.scheduler.clear(timer);
        this.aborted++;
        this.record('network', 'Request cancelled', label, 'info');
        reject(new DOMException('The request was aborted.', 'AbortError'));
      };
      const timer = this.scheduler.setTimeout(() => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', abort);
        if (!this.online) {
          this.faults++;
          this.record('network', 'Request lost while offline', label, 'error');
          reject(new TypeError('The simulated network is offline.'));
          return;
        }
        let reply: Reply;
        try {
          reply = this.handle(method, path, url, body, attempt);
        } catch (error) {
          reply = {
            status: 400,
            body: { error: error instanceof Error ? error.message : 'Invalid request' },
          };
        }
        if (reply.timeout) {
          this.faults++;
          this.record(
            'network',
            'Reply timed out after commit',
            `${label} · the server already accepted the action`,
            'error',
          );
          const error = new Error('The reply timed out. The server may have accepted this action.');
          error.name = 'TimeoutError';
          reject(error);
          return;
        }
        const status = reply.status ?? 200;
        this.delivered++;
        if (status >= 400) this.faults++;
        this.record(
          'network',
          `${status} ${label}`,
          JSON.stringify(reply.body),
          status >= 400 ? 'error' : 'success',
        );
        resolve(this.json(reply.body, status));
      }, delay);
      signal?.addEventListener('abort', abort, { once: true });
    });
  }

  private requestDelay(path: string, url: URL, sequence: number): number {
    let delay = this.gremlins.latency ? this.random.int(90, 420) : 30;
    if (path === '/api/search' && this.gremlins.reorder) {
      const length = (url.searchParams.get('q') ?? '').length;
      delay += Math.max(0, 7 - length) * 150;
    }
    if (this.gremlins.reorder && sequence % 4 === 0 && path !== '/api/search') delay += 200;
    return delay;
  }

  private handle(
    method: string,
    path: string,
    url: URL,
    body: Record<string, unknown>,
    attempt: number,
  ): Reply {
    if (path === '/api/echo' && method === 'POST') {
      if (this.gremlins.errors && attempt === 1)
        return { status: 503, body: { error: 'The echo service hiccupped. Try again.' } };
      return { body: { message: String(body.message ?? '') } };
    }
    if (path === '/api/charges') {
      if (method === 'GET')
        return {
          body: {
            charges: this.charges.filter(
              (charge) =>
                !url.searchParams.get('key') || charge.key === url.searchParams.get('key'),
            ),
          },
        };
      if (method === 'POST') {
        const key = typeof body.key === 'string' && body.key ? body.key : `unkeyed-${attempt}`;
        const existing = this.charges.find((charge) => charge.key === key);
        if (existing) return { body: existing };
        const charge: Charge = {
          id: `charge-${this.charges.length + 1}`,
          key,
          amount: Number(body.amount ?? 10),
          status: 'succeeded',
        };
        this.charges.push(charge);
        this.record('network', 'Charge committed', `${charge.id} · intent ${key}`, 'success');
        return { body: charge, timeout: this.gremlins.errors && this.charges.length === 1 };
      }
    }
    if (path === '/api/search' && method === 'GET') {
      const query = url.searchParams.get('q') ?? '';
      return {
        body: {
          query,
          results: query
            ? ['field notes', 'patterns', 'in practice'].map((suffix, index) => ({
                id: `${query}-${index + 1}`,
                title: `${query} · ${suffix}`,
                description: `A practical guide to ${query}.`,
              }))
            : [],
        },
      };
    }
    if (path === '/api/state' && method === 'GET') return { body: this.state };
    if (path === '/api/like' && method === 'POST') {
      if (this.gremlins.errors && attempt === 1)
        return { status: 503, body: { error: 'The like could not be saved.' } };
      this.state.liked = Boolean(body.liked);
      return { body: { liked: this.state.liked } };
    }
    if (path === '/api/order' && method === 'POST') {
      if (this.gremlins.errors && attempt === 1)
        return { status: 503, body: { error: 'The order could not be saved.' } };
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      if (
        ids.length !== 3 ||
        new Set(ids).size !== 3 ||
        !ids.every((id) => ['alpha', 'beta', 'gamma'].includes(id))
      )
        return { status: 400, body: { error: 'Include alpha, beta and gamma exactly once.' } };
      this.state.order = ids;
      return { body: { order: this.state.order } };
    }
    if (path === '/api/shared') {
      if (method === 'POST') {
        const operation = body.operation as SharedOperation | undefined;
        if (!operation?.id || !['increment', 'add'].includes(operation.kind))
          return { status: 400, body: { error: 'Expected {operation:{id,kind,item?}}.' } };
        this.shared.set(operation.id, { ...operation });
      }
      return { body: { ops: [...this.shared.values()] } };
    }
    if (path === '/api/note') {
      if (method === 'GET') return { body: this.note };
      if (method === 'PUT') {
        const operationId = String(body.operationId ?? '');
        if (operationId && this.noteOperations.has(operationId)) return { body: this.note };
        if (Number(body.baseVersion) !== this.note.version)
          return { status: 409, body: { ...this.note, error: 'conflict' } };
        this.note = { text: String(body.text ?? ''), version: this.note.version + 1 };
        if (operationId) this.noteOperations.add(operationId);
        return { body: this.note };
      }
    }
    if (path === '/api/feed' && method === 'GET') {
      const after = Number(url.searchParams.get('after') ?? 0);
      return {
        body: {
          messages: this.feed.filter((item) => item.seq > after && item.seq <= this.feedPublished),
        },
      };
    }
    if (path === '/api/board' && method === 'GET') return { body: this.board };
    if (path === '/api/board/operations' && method === 'POST') {
      const operation = body as unknown as BoardOperation;
      if (!operation.id || !operation.taskId || !['add', 'toggle'].includes(operation.kind))
        return { status: 400, body: { error: 'An operation needs id, taskId and kind.' } };
      this.applyBoard(operation);
      this.onBroadcast('gg-board', { type: 'invalidate' });
      this.onStream('/board', { type: 'invalidate' });
      const timeout = this.gremlins.errors && !this.boardTimeoutDelivered;
      if (timeout) this.boardTimeoutDelivered = true;
      return { body: this.board, timeout };
    }
    return {
      status: 404,
      body: {
        error: `No mock endpoint matches ${method} ${path}. Read this chapter’s API contract.`,
      },
    };
  }

  private applyBoard(operation: BoardOperation): void {
    if (this.acceptedBoardOperations.has(operation.id)) return;
    if (operation.kind === 'add') {
      if (!this.board.tasks.some((task) => task.id === operation.taskId))
        this.board.tasks.push({
          id: operation.taskId,
          title: String(operation.title ?? 'Untitled task'),
          done: false,
          version: 1,
        });
    } else {
      const task = this.board.tasks.find((item) => item.id === operation.taskId);
      if (task) {
        task.done = Boolean(operation.done);
        task.version++;
      }
    }
    this.acceptedBoardOperations.set(operation.id, { ...operation });
    this.board.revision++;
  }

  private json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  metrics(): Record<string, number> {
    return {
      requests: this.requests,
      delivered: this.delivered,
      faults: this.faults,
      cancelled: this.aborted,
      duplicateMessages: this.duplicateMessages,
      simulatedMs: this.scheduler.now,
      charges: this.charges.length,
      acceptedOperations: this.shared.size + this.acceptedBoardOperations.size,
    };
  }
}
