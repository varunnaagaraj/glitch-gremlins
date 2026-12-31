import type { Challenge, ChallengeId } from './types';

type Contract = Pick<Challenge, 'api' | 'invariants' | 'uiContract'>;

export const contracts: Record<ChallengeId, Contract> = {
  echo: {
    api: [
      {
        method: 'POST',
        path: '/api/echo',
        description:
          'Send JSON { message: string }. A request can be delayed or receive a non-success response. The first request in the error scenario is rejected without a reply.',
        response: '{ "message": "Hello, gremlins!" }',
      },
    ],
    invariants: [
      {
        id: 'echo-pending',
        title: 'Pending work is visible',
        description:
          'Immediately after submitting, the UI indicates loading or busy state and prevents an accidental second pending submission.',
      },
      {
        id: 'echo-recovery',
        title: 'Failures are recoverable',
        description:
          'A failed request produces accessible error feedback and leaves the form usable for another attempt.',
      },
      {
        id: 'echo-reply',
        title: 'A successful reply is correct',
        description:
          'After a successful request, the visible reply contains the submitted message and the UI leaves its pending state.',
      },
    ],
    uiContract: [
      {
        role: 'textbox',
        name: 'Message',
        description: 'The message input, associated with its visible label.',
      },
      {
        role: 'button',
        name: 'Send message',
        description:
          'Submits the current message. Expose pending state with aria-busy, recognizable status text, or a disabled button.',
      },
      {
        role: 'status',
        name: 'Request status',
        description:
          'Use role=status for progress and success feedback; an accessible name is optional.',
      },
      {
        role: 'alert',
        name: 'Request error',
        description:
          'Use role=alert for a failed request; hide or remove it after a new successful outcome.',
      },
      {
        role: 'test ID',
        name: 'echo-reply',
        description: 'The visible reply region. Put the returned message in its text content.',
      },
    ],
  },
  'once-only': {
    api: [
      {
        method: 'POST',
        path: '/api/charges',
        description:
          'Send JSON { amount: 10, key: string }. The server deduplicates by key. A request may commit a charge and then reject with a simulated timeout; retrying the same key returns the existing charge.',
        response: '{ "id": "charge-1", "key": "intent-1", "amount": 10, "status": "succeeded" }',
      },
      {
        method: 'GET',
        path: '/api/charges?key=KEY',
        description:
          'Look up charges for one intent key. An empty array means no committed charge was found at that observation. The lookup can still be unavailable while offline.',
        response:
          '{ "charges": [{ "id": "charge-1", "key": "intent-1", "amount": 10, "status": "succeeded" }] }',
      },
    ],
    invariants: [
      {
        id: 'payment-once',
        title: 'One intent creates one charge',
        description:
          "The simulated ledger contains at most one charge for the user's payment intent, including after double clicks and lost acknowledgments.",
      },
      {
        id: 'payment-confirmed',
        title: 'Committed payments are confirmed',
        description:
          'Once the system settles, the UI reports a paid, succeeded, or confirmed outcome for the committed charge.',
      },
      {
        id: 'payment-recovery',
        title: 'An uncertain result can recover',
        description:
          'The client resolves an ambiguous response through safe retry or status lookup instead of permanently reporting failure for a committed charge.',
      },
    ],
    uiContract: [
      {
        role: 'button',
        name: 'Pay $10',
        description:
          'Starts or safely resumes the single payment intent in this scenario. The checker may activate it twice.',
      },
      {
        role: 'test ID',
        name: 'payment-status',
        description:
          'Visible text describing the current payment outcome. A committed payment must settle to text containing paid, succeeded, or confirmed.',
      },
      {
        role: 'button',
        name: 'Retry payment',
        description: 'Optional explicit recovery action. Reuse the original intent key.',
      },
    ],
  },
  'last-word': {
    api: [
      {
        method: 'GET',
        path: '/api/search?q=QUERY',
        description:
          'Returns three matching field-note records and the query they belong to. Encode the query as a URL parameter. Responses can arrive out of order, and AbortSignal is supported.',
        response:
          '{ "query": "react", "results": [{ "id": "react-1", "title": "react · field notes", "description": "A practical guide…" }] }',
      },
    ],
    invariants: [
      {
        id: 'search-current',
        title: 'Results belong to the current query',
        description:
          'Every visible result set belongs to the current input or is explicitly marked as stale. An obsolete response cannot silently replace current results.',
      },
      {
        id: 'search-empty',
        title: 'Clearing invalidates old work',
        description:
          'After the query is cleared, no late response repopulates the results as current data.',
      },
      {
        id: 'search-settled',
        title: 'The latest query eventually settles',
        description:
          'When responses have settled, the results display the latest nonempty query and its matching data.',
      },
    ],
    uiContract: [
      {
        role: 'textbox or searchbox',
        name: 'Search',
        description: 'A labeled input whose input/change events start a new query.',
      },
      {
        role: 'test ID',
        name: 'results',
        description:
          'The results container. Set data-query to the query represented by its visible records. If you intentionally retain older results, set data-stale=true while they are stale.',
      },
    ],
  },
  'leap-of-faith': {
    api: [
      {
        method: 'GET',
        path: '/api/state',
        description:
          'Read the confirmed like and list state. The initial collection is unliked and ordered Alpha, Beta, Gamma.',
        response: '{ "liked": false, "order": ["alpha", "beta", "gamma"] }',
      },
      {
        method: 'POST',
        path: '/api/like',
        description:
          'Send JSON { liked: boolean }. A non-success response rejects the change without committing it; a success returns the accepted like state.',
        response: '{ "liked": true }',
      },
      {
        method: 'POST',
        path: '/api/order',
        description:
          'Send JSON { ids: [' +
          '"gamma", "alpha", "beta"' +
          '] }. The order must contain the original IDs once each. A rejected write leaves the previous server order unchanged.',
        response: '{ "order": ["gamma", "alpha", "beta"] }',
      },
    ],
    invariants: [
      {
        id: 'optimistic-feedback',
        title: 'The UI responds before the server',
        description:
          'Like and move actions update the visible state immediately, before the delayed network result arrives.',
      },
      {
        id: 'optimistic-rollback',
        title: 'Rejected changes are repaired',
        description:
          'A rejected write restores the confirmed state and provides visible error feedback.',
      },
      {
        id: 'optimistic-settled',
        title: 'Settled state matches the server',
        description:
          'After writes have settled, the visible like and item order match the confirmed backend state.',
      },
    ],
    uiContract: [
      {
        role: 'button',
        name: 'Like idea',
        description: 'Use aria-pressed=true or false to expose the visible like state.',
      },
      {
        role: 'button',
        name: 'Move Gamma first',
        description: 'Moves Gamma ahead of Alpha and Beta in the visible list.',
      },
      {
        role: 'test ID',
        name: 'items',
        description:
          'List container with data-order set to the comma-separated item IDs in rendered order, such as gamma,alpha,beta.',
      },
      {
        role: 'alert',
        name: 'Rejected change',
        description: 'Explain the failure when a write is rolled back.',
      },
    ],
  },
  'gossip-tabs': {
    api: [
      {
        method: 'GET',
        path: '/api/shared',
        description:
          'Read the authoritative accepted operation set. Reconcile periodically to recover notifications dropped by the cross-tab model.',
        response:
          '{ "ops": [{ "id": "peer-1", "kind": "increment" }, { "id": "peer-2", "kind": "add", "item": "pear" }] }',
      },
      {
        method: 'POST',
        path: '/api/shared',
        description:
          "Send JSON { operation: { id, kind: 'increment' | 'add', item?: string } }. Operations are deduplicated by ID. A successful response returns the accepted operation set.",
        response: '{ "ops": [] }',
      },
      {
        method: 'CHANNEL',
        path: "BroadcastChannel('gg-tabs')",
        description:
          'Broadcast an Operation or { ops: Operation[] }. Simulated peers announce accepted operations. Notifications can be delayed, duplicated, or dropped; the canonical API provides repair.',
      },
      {
        method: 'STORAGE',
        path: 'window.gg.storage',
        description:
          'A synchronous, per-client durable key/value adapter with getItem, setItem, and removeItem. Store serialized operations and the pending outbox.',
      },
    ],
    invariants: [
      {
        id: 'shared-counter',
        title: 'Every accepted increment counts once',
        description:
          'The settled counter reflects both local and simulated peer increments, without losing concurrent work or counting duplicate deliveries twice.',
      },
      {
        id: 'shared-cart',
        title: 'Every accepted cart action survives',
        description:
          'The settled cart preserves local and peer additions, deduplicated by operation identity.',
      },
      {
        id: 'shared-convergence',
        title: 'Recovery produces agreement',
        description:
          'After faults stop and reconciliation runs, the client view matches the authoritative accepted operation set.',
      },
    ],
    uiContract: [
      { role: 'button', name: 'Increment', description: 'Accepts one local increment operation.' },
      {
        role: 'button',
        name: 'Add apple',
        description: 'Accepts one local cart addition with item=apple.',
      },
      {
        role: 'test ID',
        name: 'counter',
        description: 'Contains the current numeric counter value.',
      },
      {
        role: 'test ID',
        name: 'cart',
        description:
          'Contains the names of the accepted cart items. Keep duplicates of different accepted actions distinct; deduplicate repeated delivery of the same action.',
      },
    ],
  },
  'tunnel-mode': {
    api: [
      {
        method: 'GET',
        path: '/api/note',
        description:
          "Read the server's text and version. Initial text is “A small thought.” at version 1.",
        response: '{ "text": "A small thought.", "version": 1 }',
      },
      {
        method: 'PUT',
        path: '/api/note',
        description:
          'Send JSON { text, baseVersion, operationId }. A stable operationId makes repeated attempts idempotent. A stale baseVersion returns HTTP 409 with the remote text and current version.',
        response: '{ "text": "A teammate’s idea.", "version": 2, "error": "conflict" }',
      },
      {
        method: 'STORAGE',
        path: 'window.gg.storage',
        description:
          'Persist the local note, pending operation, and conflict branches synchronously. The checker remounts the learner bundle while preserving this storage and server state.',
      },
    ],
    invariants: [
      {
        id: 'note-durable',
        title: 'Acknowledged text survives reload',
        description:
          'Text accepted while offline remains present after the simulated client reload. Memory alone is not durable.',
      },
      {
        id: 'note-conflicts',
        title: 'Conflicting work is preserved',
        description:
          'Both the local edit and the remote competing edit remain visible or are explicitly resolved without silent loss.',
      },
      {
        id: 'note-synced',
        title: 'The queue settles after recovery',
        description:
          'After reconnection, the newest local edit reaches the server and the sync status truthfully reports its settled state.',
      },
    ],
    uiContract: [
      {
        role: 'textbox',
        name: 'Note',
        description:
          'A labeled textarea. The input handler must persist accepted text before acknowledging a local save.',
      },
      {
        role: 'test ID',
        name: 'sync-status',
        description:
          'Distinguish local durability, pending sync, and confirmed server synchronization.',
      },
      {
        role: 'test ID',
        name: 'conflicts',
        description:
          'Show preserved local and remote text or an explicit resolution. Keep the competing edit inspectable after sync.',
      },
    ],
  },
  'the-firehose': {
    api: [
      {
        method: 'SOCKET',
        path: "new WebSocket('/stream')",
        description:
          'Receives JSON messages { id, seq, text }. Events can arrive in bursts, out of order, with duplicates or gaps. The connection can close and must be recovered.',
        response: '{ "id": "event-4", "seq": 4, "text": "Gremlin event 4" }',
      },
      {
        method: 'GET',
        path: '/api/feed?after=SEQUENCE',
        description:
          'Returns published messages with a larger sequence than the cursor. Future messages are not included. Use the highest contiguous accepted sequence, or request from zero, to repair gaps.',
        response: '{ "messages": [{ "id": "event-4", "seq": 4, "text": "Gremlin event 4" }] }',
      },
    ],
    invariants: [
      {
        id: 'feed-unique',
        title: 'Every event appears once',
        description:
          'Duplicate socket deliveries and overlapping history responses do not create repeated visible feed rows.',
      },
      {
        id: 'feed-ordered',
        title: 'The visible feed is ordered',
        description:
          'Rendered event rows are in ascending sequence order, independent of arrival order.',
      },
      {
        id: 'feed-complete',
        title: 'Missing events are recovered',
        description:
          'After reconnect and backfill settle, the feed contains all events published by the scripted session.',
      },
      {
        id: 'feed-input',
        title: 'Input survives stream updates',
        description:
          "The Draft field retains the user's accepted text throughout bursts and recovery. Timing metrics are reported separately and do not block a pass.",
      },
    ],
    uiContract: [
      {
        role: 'textbox',
        name: 'Draft',
        description: 'A labeled input whose text remains intact while the feed updates.',
      },
      {
        role: 'test ID',
        name: 'feed',
        description:
          'The visible event list. Put data-seq=<number> on every event row so ordering and deduplication are observable.',
      },
    ],
  },
  'all-together-now': {
    api: [
      {
        method: 'GET',
        path: '/api/board',
        description:
          'Returns the authoritative task snapshot and its monotonically increasing revision. Initial tasks are harness (“Ship the gremlin harness”) and replay (“Write replay notes”), both incomplete.',
        response:
          '{ "tasks": [{ "id": "harness", "title": "Ship the gremlin harness", "done": false, "version": 1 }], "revision": 1 }',
      },
      {
        method: 'POST',
        path: '/api/board/operations',
        description:
          "Send JSON { id, kind: 'add' | 'toggle', taskId, title?, done? }. Use an operation ID separate from taskId. The server deduplicates operations and returns a board snapshot. A committed write can lose its acknowledgment.",
        response: '{ "tasks": [], "revision": 2 }',
      },
      {
        method: 'CHANNEL',
        path: "BroadcastChannel('gg-board')",
        description:
          "Receives a board snapshot or { type: 'invalidate' }. Simulated peer notifications are hints; reconcile through the API to repair dropped messages.",
      },
      {
        method: 'SOCKET',
        path: "new WebSocket('/board')",
        description:
          'Optional alternative notification channel using the same snapshot or invalidation messages.',
      },
      {
        method: 'STORAGE',
        path: 'window.gg.storage',
        description:
          'Persist pending local operations before acknowledging an action. Restore and retry them with their original IDs after a simulated reload.',
      },
    ],
    invariants: [
      {
        id: 'board-once',
        title: 'One intent creates one task',
        description:
          'A new local task appears once, even when a committed create operation loses its acknowledgment and is retried.',
      },
      {
        id: 'board-preserved',
        title: 'Local and remote work survives',
        description:
          'The visible board preserves accepted local work, remote collaborator updates, and completion state without overwriting pending intent.',
      },
      {
        id: 'board-converged',
        title: 'The board settles consistently',
        description:
          'After faults stop and pending work is reconciled, the visible board agrees with the authoritative server state.',
      },
    ],
    uiContract: [
      { role: 'textbox', name: 'Task title', description: 'The input for a new local task.' },
      {
        role: 'button',
        name: 'Add task',
        description:
          'Accepts the current title as one create intent and provides immediate feedback.',
      },
      {
        role: 'test ID',
        name: 'board',
        description:
          'The task list. Each task row must have data-testid=task-TASKID using its stable task ID.',
      },
      {
        role: 'checkbox',
        name: 'The task title',
        description:
          'Each task has a checkbox named by its full title. Its checked state represents the currently visible completion state.',
      },
    ],
  },
};
