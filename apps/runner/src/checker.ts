import type { ChallengeId, InvariantResult, RunResult } from '../../../packages/engine/src/types';
import { SandboxRuntime } from './runtime';

const definitions: Record<ChallengeId, [string, string][]> = {
  echo: [
    ['echo-pending', 'Show a pending state'],
    ['echo-recovery', 'Recover from a failed request'],
    ['echo-reply', 'Show the successful reply'],
  ],
  'once-only': [
    ['payment-once', 'One intent creates one charge'],
    ['payment-confirmed', 'Confirm the accepted charge'],
    ['payment-recovery', 'Recover from an ambiguous timeout'],
  ],
  'last-word': [
    ['search-current', 'Visible results belong to the current query'],
    ['search-empty', 'Clearing the query clears results'],
    ['search-settled', 'The latest search settles'],
  ],
  'leap-of-faith': [
    ['optimistic-feedback', 'Give immediate optimistic feedback'],
    ['optimistic-rollback', 'Roll back rejected writes'],
    ['optimistic-settled', 'Settle to the accepted server state'],
  ],
  'gossip-tabs': [
    ['shared-counter', 'Preserve every accepted increment'],
    ['shared-cart', 'Merge accepted cart additions'],
    ['shared-convergence', 'Converge after messages are lost'],
  ],
  'tunnel-mode': [
    ['note-durable', 'Preserve edits across a modeled reload'],
    ['note-conflicts', 'Keep both conflicting versions'],
    ['note-synced', 'Drain the durable queue after reconnect'],
  ],
  'the-firehose': [
    ['feed-unique', 'Render every event at most once'],
    ['feed-ordered', 'Render events in sequence order'],
    ['feed-complete', 'Backfill gaps after reconnect'],
    ['feed-input', 'Preserve the user’s draft'],
  ],
  'all-together-now': [
    ['board-once', 'Apply each task intent once'],
    ['board-preserved', 'Preserve local and teammate work'],
    ['board-converged', 'Converge on the accepted board'],
  ],
};

function accessibleName(element: Element): string {
  const explicit = element.getAttribute('aria-label');
  if (explicit) return explicit.trim();
  const labelled = element.getAttribute('aria-labelledby');
  if (labelled)
    return labelled
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  ) {
    const label = [...(element.labels ?? [])]
      .map((item) => item.textContent)
      .join(' ')
      .trim();
    if (label) return label;
  }
  return (element.textContent ?? element.getAttribute('title') ?? '').trim();
}
function named<T extends Element>(root: HTMLElement, selector: string, name: string): T {
  const element = [...root.querySelectorAll<T>(selector)].find(
    (item) => accessibleName(item).toLowerCase() === name.toLowerCase(),
  );
  if (!element)
    throw new Error(
      `The checker could not find “${name}”. Use the accessible name from the UI contract.`,
    );
  return element;
}
const button = (runtime: SandboxRuntime, name: string) =>
  named<HTMLButtonElement>(
    runtime.root,
    'button,[role="button"],input[type="submit"],input[type="button"]',
    name,
  );
const textbox = (runtime: SandboxRuntime, name: string) =>
  named<HTMLInputElement | HTMLTextAreaElement>(
    runtime.root,
    'input,textarea,[role="textbox"]',
    name,
  );
function testElement(runtime: SandboxRuntime, id: string): HTMLElement {
  const element = runtime.root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!element)
    throw new Error(
      `The checker could not find data-testid="${id}". See the chapter’s UI contract.`,
    );
  return element;
}
function fill(
  runtime: SandboxRuntime,
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  runtime.record('user', `Type into ${accessibleName(element)}`, value);
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}
function click(runtime: SandboxRuntime, element: HTMLElement, label?: string): void {
  runtime.record('user', label ?? `Click ${accessibleName(element)}`);
  element.click();
}
const content = (element: Element | null): string => (element?.textContent ?? '').trim();
const itemsOrder = (runtime: SandboxRuntime): string =>
  testElement(runtime, 'items').getAttribute('data-order') ?? '';
function storageContainsText(runtime: SandboxRuntime, text: string): boolean {
  const contains = (value: unknown): boolean =>
    typeof value === 'string'
      ? value === text
      : Array.isArray(value)
        ? value.some(contains)
        : value !== null && typeof value === 'object'
          ? Object.values(value).some(contains)
          : false;
  return [...runtime.backend.storage.values()].some((value) => {
    if (value === text) return true;
    try {
      return contains(JSON.parse(value));
    } catch {
      return false;
    }
  });
}

export async function runChecks(runtime: SandboxRuntime): Promise<RunResult> {
  const checks: InvariantResult[] = [];
  const expected = definitions[runtime.options.challengeId];
  const assert = (id: string, passed: boolean, detail: string, evidence?: string) => {
    const title = expected.find((item) => item[0] === id)?.[1] ?? id;
    const event = runtime.record(
      'ui',
      passed ? `Pass · ${title}` : `Violation · ${title}`,
      detail,
      passed ? 'success' : 'error',
    );
    checks.push({ id, title, passed, detail, eventId: evidence ?? event.id });
  };
  runtime.record(
    'system',
    'Automated check started',
    `Seed ${runtime.options.seed}. User actions and faults use virtual time.`,
  );
  try {
    switch (runtime.options.challengeId) {
      case 'echo': {
        const message = `Hello, gremlins! (${runtime.options.seed})`;
        const input = textbox(runtime, 'Message');
        fill(runtime, input, message);
        await runtime.flush();
        const send = button(runtime, 'Send message');
        click(runtime, send);
        await runtime.flush();
        const status = content(runtime.root.querySelector('[role="status"]'));
        const pending =
          send.disabled ||
          !!runtime.root.querySelector('[aria-busy="true"]') ||
          /sending|loading|pending/i.test(status);
        assert(
          'echo-pending',
          pending,
          pending
            ? 'The UI acknowledges the request before its reply arrives.'
            : 'No pending state was visible while the request was in flight.',
        );
        await runtime.advance(1600);
        const errorVisible = !!content(runtime.root.querySelector('[role="alert"]'));
        const canRetry = !button(runtime, 'Send message').disabled;
        click(runtime, button(runtime, 'Send message'), 'Retry the same message');
        await runtime.advance(1800);
        const reply = content(testElement(runtime, 'echo-reply'));
        assert(
          'echo-recovery',
          (!runtime.backend.gremlins.errors || errorVisible) && canRetry && reply === message,
          errorVisible && canRetry
            ? 'The failed request had an accessible error and could be retried.'
            : 'Expose an accessible error and re-enable submission after failure.',
        );
        assert(
          'echo-reply',
          reply === message && !content(runtime.root.querySelector('[role="alert"]')),
          reply === message
            ? 'The successful reply matches the submitted message and clears the old error.'
            : `Expected the echoed message. Observed: ${reply || '(empty)'}.`,
        );
        break;
      }
      case 'once-only': {
        const pay = button(runtime, 'Pay $10');
        click(runtime, pay);
        click(runtime, pay, 'A duplicate click arrives');
        await runtime.advance(4500);
        const retry = [...runtime.root.querySelectorAll<HTMLButtonElement>('button')].find(
          (item) => /retry payment/i.test(accessibleName(item)) && !item.disabled,
        );
        if (retry) {
          click(runtime, retry);
          await runtime.advance(2500);
        }
        const status = content(testElement(runtime, 'payment-status'));
        assert(
          'payment-once',
          runtime.backend.charges.length === 1,
          `One intent created ${runtime.backend.charges.length} charge${runtime.backend.charges.length === 1 ? '' : 's'} on the mock server.`,
        );
        const confirmed =
          /succeed|paid|confirmed|complete/i.test(status) &&
          !/not paid|unconfirmed|failed/i.test(status);
        assert(
          'payment-confirmed',
          confirmed && runtime.backend.charges.length === 1,
          confirmed
            ? 'The UI confirms the charge that the server accepted.'
            : `The server ledger and visible payment state disagree: “${status}”.`,
        );
        assert(
          'payment-recovery',
          confirmed && !/failed|error|unknown/i.test(status),
          confirmed
            ? 'The lost success response was reconciled without declaring an accepted charge failed.'
            : 'After the timeout settles, look up or retry the original idempotency key.',
        );
        break;
      }
      case 'last-word': {
        let firstViolation: string | undefined;
        const observe = () => {
          const field = runtime.root.querySelector<HTMLInputElement>(
            'input[aria-label="Search"],input[type="search"],input',
          );
          const results = runtime.root.querySelector('[data-testid="results"]');
          if (
            !field ||
            !results ||
            !content(results) ||
            results.getAttribute('data-stale') === 'true'
          )
            return;
          if (results.getAttribute('data-query') !== field.value && !firstViolation)
            firstViolation = runtime.record(
              'ui',
              'Stale results became visible',
              `Current query “${field.value}”; results belong to “${results.getAttribute('data-query')}”.`,
              'error',
            ).id;
        };
        runtime.observers.add(observe);
        fill(runtime, textbox(runtime, 'Search'), 'g');
        await runtime.advance(60);
        fill(runtime, textbox(runtime, 'Search'), 'gl');
        await runtime.advance(60);
        fill(runtime, textbox(runtime, 'Search'), 'glitch');
        await runtime.advance(2600);
        const results = testElement(runtime, 'results');
        const current =
          results.getAttribute('data-query') === 'glitch' &&
          content(results).toLowerCase().includes('glitch');
        assert(
          'search-current',
          !firstViolation && current,
          !firstViolation && current
            ? 'No older response replaced results for the current query.'
            : 'An older response became visible without an explicit stale marker.',
          firstViolation,
        );
        fill(runtime, textbox(runtime, 'Search'), '');
        await runtime.advance(1800);
        const empty = !content(testElement(runtime, 'results'));
        assert(
          'search-empty',
          empty,
          empty
            ? 'Clearing the query also cleared its results.'
            : 'Old results remained visible after the query was cleared.',
        );
        const settled = !runtime.root.querySelector('[aria-busy="true"]') && current;
        assert(
          'search-settled',
          settled,
          settled
            ? 'The latest search completed and the UI left its loading state.'
            : 'The current search never produced current results or remained busy.',
        );
        runtime.observers.delete(observe);
        break;
      }
      case 'leap-of-faith': {
        await runtime.advance(1000);
        const like = button(runtime, 'Like idea');
        click(runtime, like);
        await runtime.flush();
        const likeImmediate = button(runtime, 'Like idea').getAttribute('aria-pressed') === 'true';
        await runtime.advance(1400);
        const likeRolledBack =
          button(runtime, 'Like idea').getAttribute('aria-pressed') === 'false';
        const likeErrorVisible = !!content(runtime.root.querySelector('[role="alert"]'));
        click(runtime, button(runtime, 'Move Gamma first'));
        await runtime.flush();
        const reorderImmediate = itemsOrder(runtime) === 'gamma,alpha,beta';
        await runtime.advance(1400);
        const orderRolledBack = itemsOrder(runtime) === 'alpha,beta,gamma';
        const orderErrorVisible = !!content(runtime.root.querySelector('[role="alert"]'));
        assert(
          'optimistic-feedback',
          likeImmediate && reorderImmediate,
          `Like feedback: ${likeImmediate ? 'immediate' : 'waited for server'}. Reorder feedback: ${reorderImmediate ? 'immediate' : 'waited for server'}.`,
        );
        const rollbackOk =
          likeRolledBack && orderRolledBack && likeErrorVisible && orderErrorVisible;
        assert(
          'optimistic-rollback',
          !runtime.backend.gremlins.errors || rollbackOk,
          rollbackOk
            ? 'Both rejected mutations restored their confirmed baseline and exposed an accessible error.'
            : 'A rejected mutation remained visible or failed to expose an accessible error.',
        );
        click(runtime, button(runtime, 'Like idea'));
        await runtime.advance(1400);
        click(runtime, button(runtime, 'Move Gamma first'));
        await runtime.advance(1400);
        const settled =
          button(runtime, 'Like idea').getAttribute('aria-pressed') ===
            String(runtime.backend.state.liked) &&
          itemsOrder(runtime) === runtime.backend.state.order.join(',') &&
          runtime.backend.state.liked;
        assert(
          'optimistic-settled',
          settled,
          settled
            ? 'The final UI matches both accepted writes.'
            : 'After recovery, the UI and accepted server state differ.',
        );
        break;
      }
      case 'gossip-tabs': {
        await runtime.advance(1000);
        click(runtime, button(runtime, 'Increment'));
        click(runtime, button(runtime, 'Add apple'));
        await runtime.advance(1300);
        runtime.backend.remoteShared({ id: 'peer-1', kind: 'increment' });
        runtime.backend.setOnline(false);
        runtime.backend.remoteShared({ id: 'peer-2', kind: 'increment' });
        runtime.backend.remoteShared({ id: 'peer-3', kind: 'add', item: 'pear' });
        await runtime.advance(800);
        runtime.backend.setOnline(true);
        window.dispatchEvent(new Event('online'));
        await runtime.advance(4800);
        const counter = Number(content(testElement(runtime, 'counter')).replace(/[^\d-]/g, ''));
        const cart = content(testElement(runtime, 'cart')).toLowerCase();
        const counterOk = counter === 3;
        const cartOk =
          (cart.match(/apple/g) ?? []).length === 1 && (cart.match(/pear/g) ?? []).length === 1;
        assert(
          'shared-counter',
          counterOk,
          `Expected 3 accepted increments. The local view shows ${counter}.`,
        );
        assert(
          'shared-cart',
          cartOk,
          cartOk
            ? 'Both the local apple and the remote pear survive.'
            : `Expected one apple and one pear. Observed: “${cart}”.`,
        );
        assert(
          'shared-convergence',
          counterOk && cartOk && runtime.backend.shared.size === 5,
          counterOk && cartOk
            ? 'The local view matches the canonical operation set within 5 seconds after recovery.'
            : 'Dropped cross-tab hints left the view divergent; reconcile from the operation set.',
        );
        break;
      }
      case 'tunnel-mode': {
        await runtime.advance(1200);
        runtime.backend.setOnline(false);
        window.dispatchEvent(new Event('offline'));
        const draft = `Remember the gremlins. Seed ${runtime.options.seed}.`;
        fill(runtime, textbox(runtime, 'Note'), draft);
        await runtime.flush();
        const persisted = storageContainsText(runtime, draft);
        runtime.backend.remoteNote();
        await runtime.advance(600);
        await runtime.reload();
        const restored = textbox(runtime, 'Note').value === draft;
        assert(
          'note-durable',
          persisted && restored,
          persisted && restored
            ? 'The complete acknowledged edit survived a modeled reload while offline.'
            : 'Write the edit to durable modeled storage before acknowledging it in the UI.',
        );
        await runtime.advance(500);
        runtime.backend.setOnline(true);
        window.dispatchEvent(new Event('online'));
        await runtime.advance(6500);
        const conflicts = content(testElement(runtime, 'conflicts'));
        const both = conflicts.includes(draft) && /teammate.{0,3}s idea/i.test(conflicts);
        assert(
          'note-conflicts',
          both,
          both
            ? 'Both the local edit and the remote version remain visible in the conflict record.'
            : 'The conflicting remote edit or the local branch disappeared.',
        );
        const syncStatus = content(testElement(runtime, 'sync-status'));
        const synced =
          runtime.backend.note.text === draft &&
          textbox(runtime, 'Note').value === draft &&
          /synced|saved.*server/i.test(syncStatus) &&
          !/offline|waiting|syncing/i.test(syncStatus);
        assert(
          'note-synced',
          synced,
          synced
            ? 'The queued local version reached the server after the conflict was preserved.'
            : `The queue did not settle to the preserved local text. Server text: “${runtime.backend.note.text}”.`,
        );
        break;
      }
      case 'the-firehose': {
        runtime.startFeed();
        const draft = 'My draft stays right here.';
        fill(runtime, textbox(runtime, 'Draft'), draft);
        await runtime.advance(5200);
        const feed = testElement(runtime, 'feed');
        const sequences = [...feed.querySelectorAll('[data-seq]')].map((item) =>
          Number(item.getAttribute('data-seq')),
        );
        const unique = sequences.length > 0 && new Set(sequences).size === sequences.length;
        const ordered =
          sequences.length > 0 &&
          sequences.every((value, index) => index === 0 || value > sequences[index - 1]);
        const complete =
          sequences.length === 12 && sequences.every((value, index) => value === index + 1);
        assert(
          'feed-unique',
          unique,
          unique
            ? 'No duplicate event is rendered.'
            : `The feed contains repeated sequence numbers: ${sequences.join(', ')}.`,
        );
        assert(
          'feed-ordered',
          ordered,
          ordered
            ? 'Every rendered event follows its predecessor.'
            : `Observed order: ${sequences.join(', ') || '(empty)'}.`,
        );
        assert(
          'feed-complete',
          complete,
          complete
            ? 'All 12 published events are present, including the missing live event and the outage gap.'
            : `Expected sequences 1–12. Observed: ${sequences.join(', ') || '(empty)'}.`,
        );
        assert(
          'feed-input',
          textbox(runtime, 'Draft').value === draft,
          textbox(runtime, 'Draft').value === draft
            ? 'The typed draft survived bursts and reconnections. Frame timing is reported separately from correctness.'
            : 'Updating the feed replaced the user’s draft.',
        );
        break;
      }
      case 'all-together-now': {
        await runtime.advance(1200);
        runtime.backend.setOnline(false);
        window.dispatchEvent(new Event('offline'));
        const title = `Keep this task safe (${runtime.options.seed})`;
        fill(runtime, textbox(runtime, 'Task title'), title);
        await runtime.flush();
        const add = button(runtime, 'Add task');
        click(runtime, add);
        click(runtime, add, 'A duplicate submit arrives');
        await runtime.flush();
        runtime.backend.remoteBoard({
          id: 'remote-add',
          kind: 'add',
          taskId: 'peer-task',
          title: 'Review the failure timeline',
        });
        runtime.backend.remoteBoard({
          id: 'remote-toggle',
          kind: 'toggle',
          taskId: 'harness',
          done: true,
        });
        await runtime.advance(700);
        await runtime.reload();
        const survived = content(testElement(runtime, 'board')).includes(title);
        runtime.backend.setOnline(true);
        window.dispatchEvent(new Event('online'));
        await runtime.advance(6500);
        const board = testElement(runtime, 'board');
        const boardText = content(board);
        const localTasks = runtime.backend.board.tasks.filter((task) => task.title === title);
        const rows = [...board.querySelectorAll<HTMLElement>('[data-testid^="task-"]')];
        const localRows = rows.filter((row) => content(row).includes(title));
        const once = localTasks.length === 1 && localRows.length === 1;
        assert(
          'board-once',
          once,
          `The one local intent produced ${localTasks.length} server task(s) and ${localRows.length} rendered task(s).`,
        );
        const preserved =
          survived &&
          boardText.includes(title) &&
          boardText.includes('Review the failure timeline') &&
          boardText.includes('Write replay notes');
        assert(
          'board-preserved',
          preserved,
          preserved
            ? 'The offline task survived reload and the remote teammate’s task is preserved.'
            : 'An offline intent, an existing task, or the remote teammate’s task was lost.',
        );
        const same =
          rows.length === runtime.backend.board.tasks.length &&
          runtime.backend.board.tasks.every((task) => {
            const row = rows.find((item) => item.getAttribute('data-testid') === `task-${task.id}`);
            const checkbox = row?.querySelector<HTMLInputElement>('input[type="checkbox"]');
            return !!row && content(row).includes(task.title) && checkbox?.checked === task.done;
          });
        assert(
          'board-converged',
          same && once && preserved,
          same
            ? 'Each rendered task and completion state matches the canonical board.'
            : 'The final board differs from the server’s accepted tasks or completion states.',
        );
        break;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    runtime.record('system', 'The check could not complete a step', message, 'error');
    for (const [id] of expected)
      if (!checks.some((check) => check.id === id)) assert(id, false, message);
  }
  if (runtime.runtimeErrors.length && checks.every((check) => check.passed)) {
    const event = runtime.record(
      'system',
      'Unhandled learner error',
      runtime.runtimeErrors[0],
      'error',
    );
    checks.push({
      id: 'runtime-health',
      title: 'Complete without unhandled errors',
      passed: false,
      detail: runtime.runtimeErrors[0],
      eventId: event.id,
    });
  }
  const passed = checks.length >= expected.length && checks.every((check) => check.passed);
  runtime.record(
    'system',
    passed ? 'All invariants passed' : 'Check finished with a violation',
    `${checks.filter((check) => check.passed).length}/${checks.length} invariants passed.`,
    passed ? 'success' : 'error',
  );
  return {
    challengeId: runtime.options.challengeId,
    seed: runtime.options.seed,
    passed,
    checks,
    events: runtime.events,
    duration: runtime.realDuration,
    metrics: runtime.backend.metrics(),
    completedAt: new Date().toISOString(),
  };
}
