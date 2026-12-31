import type { ChallengeContent } from './types';

/** Original lesson content. APIs and observable contracts are filled from contracts.ts. */
export const chapterContent: ChallengeContent[] = [
  {
    id: 'echo',
    number: 1,
    version: '1.0.0',
    title: 'Echo',
    subtitle: 'A reply is worth waiting for.',
    description: 'Build a message form that tells the truth while the network takes its time.',
    difficulty: 'Starter',
    duration: '15–25 min',
    accent: '#c8f36b',
    concepts: ['Async state', 'Loading & errors', 'Accessible feedback'],
    story: [
      'The smallest useful interface is a promise: send something, then find out what happened. Your first assignment is a message terminal. A user types a message, presses Send, and expects to see the reply.',
      'There is one complication. The gremlins can make the server slow or return an error. The starter assumes every request succeeds immediately. Make the uncertainty visible without leaving the form stuck or announcing a success that never happened.',
      'Start by trying the form, then run a check. A red result is evidence about an observable behavior. Open that event in the timeline, read the UI snapshot, and fix one state transition at a time.',
    ],
    tasks: [
      {
        id: 'echo-1',
        title: 'Meet the contract',
        description:
          "Keep a labeled Message field, a Send button, a visible status, and a reply region. Send the field's current value to the echo endpoint.",
      },
      {
        id: 'echo-2',
        title: 'Give waiting a state',
        description:
          'Show a recognizable loading message as soon as a submission starts. Prevent an accidental second submission while that request is pending.',
      },
      {
        id: 'echo-3',
        title: 'Make failure recoverable',
        description:
          "Handle network errors and non-success HTTP responses. Leave the user's message available, explain the error, and allow another attempt.",
      },
      {
        id: 'echo-4',
        title: 'Finish honestly',
        description:
          'Display the returned message on success, clear stale errors, and restore the form on every outcome. Replay the failing seed, then try a fresh seed.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Think in states',
        body: 'Write down idle, pending, succeeded, and failed before changing code. A pending operation must always leave pending, including when fetch throws or the server returns a non-2xx response.',
      },
      {
        title: 'Two kinds of failure',
        body: 'fetch can reject, but an HTTP error can also resolve to a Response. Check response.ok before treating the body as a successful echo. Keep cleanup in a finally block.',
      },
      {
        title: 'A small state machine',
        body: 'At submit: capture the message, mark loading, and clear the old reply/error. In try: await the response and check ok. In catch: show an error. In finally: release the busy state. Disable Send while busy.',
      },
    ],
    debrief: {
      summary:
        'A reliable form makes its uncertainty explicit. The useful unit is the whole request lifecycle, not just the line after await.',
      sections: [
        {
          title: 'Represent mutually exclusive states',
          body: 'A single status such as idle, loading, success, or error is easier to reason about than unrelated booleans that can accidentally say both loading and finished. Derived button state and readable feedback should describe the same operation.',
        },
        {
          title: 'Make recovery part of the happy path',
          body: 'An error is a normal result of an unreliable network. Keeping input intact and restoring the control lets the user make another attempt. Clearing every field before a response arrives would turn a recoverable error into lost work.',
        },
        {
          title: 'Where this approach stops',
          body: 'Disabling the button helps prevent repeated clicks in this browser. It cannot prove that a server-side action happened only once. The next chapter introduces that separate guarantee.',
        },
      ],
      takeaways: [
        'Describe pending work immediately.',
        'Check HTTP status as well as thrown errors.',
        'Restore usable controls on both success and failure.',
        'Use accessible status and alert feedback.',
      ],
    },
    stretch: [],
  },
  {
    id: 'once-only',
    number: 2,
    version: '1.0.0',
    title: 'Once Only',
    subtitle: 'One intent. One receipt.',
    description:
      'Make a payment-style action safe when a click repeats and an acknowledgment disappears.',
    difficulty: 'Intermediate',
    duration: '25–40 min',
    accent: '#f6c76b',
    concepts: ['Idempotency', 'Ambiguous outcomes', 'Safe retries'],
    story: [
      'You are building the checkout for a very small gremlin shop. Pressing Pay creates a charge in a simulated ledger. No real payment is involved, but a duplicate charge still fails the exercise.',
      'The gremlins have learned a particularly mean trick: let the server accept a charge, then lose its response. An error in the browser does not tell you whether the operation happened. Retrying with a new identity can create a second charge.',
      "Separate a user's intent from an individual HTTP attempt. Your UI should settle on the receipt for that intent, even when several transport attempts are needed to discover it.",
    ],
    tasks: [
      {
        id: 'once-only-1',
        title: 'Define an intent',
        description:
          'Create one stable identity for a payment intent. Keep it through double clicks, failed responses, retries, and any status lookup for that same payment.',
      },
      {
        id: 'once-only-2',
        title: 'Protect the boundary',
        description:
          "Send the identity through the API's idempotency contract. Client-side button disabling is useful feedback, but the server must be able to recognize the repeated operation.",
      },
      {
        id: 'once-only-3',
        title: 'Handle an unknown outcome',
        description:
          'Distinguish an unconfirmed request from a rejected payment. Resolve a lost acknowledgment by looking up or safely retrying the same intent.',
      },
      {
        id: 'once-only-4',
        title: 'Show one receipt',
        description:
          'When the system settles, show the committed receipt and never a permanent failure for a charge that the ledger accepted.',
      },
      {
        id: 'once-only-5',
        title: 'Replay the double click',
        description:
          "Run the scripted double click and lost-response cases. Use the timeline's server events to compare transport attempts with ledger effects.",
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Name the operation, not the request',
        body: 'If a retry gets a new key, the server cannot know that it is the same intent. Generate an intent ID before the first request and retain it until the outcome is known.',
      },
      {
        title: 'A timeout is not a decline',
        body: 'The server may already have committed the effect before the client sees a failure. Use the documented status lookup or retry the same idempotent request. Do not interpret a missing acknowledgment as proof of rejection.',
      },
      {
        title: 'A bounded recovery loop',
        body: 'Keep a synchronous busy guard, a stable intent ID, and the final receipt. Attempt the same operation again after a short delay while it is unconfirmed. Every attempt must carry the same key; clear pending only when you have a settled outcome or explicitly present an unresolved one.',
      },
    ],
    debrief: {
      summary:
        'Exactly one visible click is not the same thing as exactly one server effect. Safe retries depend on an identity shared by the client and the authority that commits the operation.',
      sections: [
        {
          title: 'The server owns deduplication',
          body: 'The client can prevent unnecessary attempts, but it cannot guarantee that the transport will deliver an operation just once. The simulated ledger associates an idempotency key with a committed result and returns that result to repeated attempts.',
        },
        {
          title: 'Unknown is a real state',
          body: 'A missing response leaves the client uncertain. A useful UI can say confirming, retain the operation identity, and reconcile with the server. A permanent failed label would be wrong after a commit whose acknowledgment was lost.',
        },
        {
          title: 'Scope and retention matter',
          body: 'In a production system, the server also needs to define the lifetime and scope of keys, reject conflicting payloads under the same key, and persist deduplication alongside the business transaction. This lab focuses on the client protocol and observable outcome.',
        },
      ],
      takeaways: [
        'Use one key per business intent.',
        'Reuse that key for transport retries.',
        'Do not equate timeout with rejection.',
        'Confirm the result before starting a new intent.',
      ],
    },
    stretch: [],
  },
  {
    id: 'last-word',
    number: 3,
    version: '1.0.0',
    title: 'Last Word',
    subtitle: 'The newest question owns the answer.',
    description:
      'Keep search results attached to the current query when responses arrive backward.',
    difficulty: 'Intermediate',
    duration: '20–35 min',
    accent: '#83d8f3',
    concepts: ['Race conditions', 'Request identity', 'Cancellation'],
    story: [
      'The search endpoint works perfectly. It returns the right results for every query. Your interface can still be wrong: an older response can arrive after a newer one and overwrite the screen.',
      'The gremlins will type a sequence of queries, delay each response differently, and sometimes clear the input while a request is in flight. Your job is to keep every visible result associated with the text the user is looking at now.',
      'Debouncing may reduce work, but it is not a correctness proof. Solve the ordering problem first. Then decide whether cancellation and debouncing improve the experience.',
    ],
    tasks: [
      {
        id: 'last-word-1',
        title: 'Reproduce the race',
        description:
          'Run the starter and watch the user and network lanes. Find a response that was sent for an older query but arrived after a newer one.',
      },
      {
        id: 'last-word-2',
        title: 'Track the current request',
        description:
          'Attach an identity to each query transition. Commit a response only when it still belongs to the current query or mark stale results explicitly.',
      },
      {
        id: 'last-word-3',
        title: 'Handle the empty query',
        description:
          'Clearing Search must also invalidate outstanding work. Clear results or mark them stale; a late response must not repopulate an empty query as current data.',
      },
      {
        id: 'last-word-4',
        title: 'Separate cancellation from correctness',
        description:
          'Use cancellation if you want to stop unnecessary work, while keeping a response-identity check at the point where you update the UI.',
      },
      {
        id: 'last-word-5',
        title: 'Test more than one schedule',
        description:
          'Replay the failing seed and run fresh seeds. The current input, displayed query metadata, and rendered results should agree at every observation.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Compare before you commit',
        body: 'A response can be correct for the query that created it and incorrect for the screen now. The important check happens immediately before changing visible results.',
      },
      {
        title: 'Make invalidation monotonic',
        body: 'Increment a request generation for every query change, including clearing the field. Capture that generation in the request and ignore responses whose captured value is no longer current.',
      },
      {
        title: 'Guard every branch',
        body: 'Capture requestId = ++latest. Clear the previous results, fetch the new query, then update results only if requestId === latest. Apply the same guard to catch and finally so an obsolete error or completion cannot overwrite a newer loading state.',
      },
    ],
    debrief: {
      summary:
        'Arrival order is not intent order. A small response-identity rule prevents an entire class of stale UI bugs.',
      sections: [
        {
          title: 'Commit authority is the key',
          body: 'The newest query owns the visible state. A sequence number makes that ownership explicit without relying on how quickly requests finish. The check must protect success, error, and loading cleanup.',
        },
        {
          title: 'Cancellation saves work',
          body: 'Aborting superseded requests can improve efficiency. It should support an ownership rule instead of replacing it: a request can finish near the moment cancellation occurs, and other async work can continue after transport completion.',
        },
        {
          title: 'Stale data can be a deliberate design',
          body: 'Some interfaces intentionally retain previous results while loading. That is compatible with the lesson when stale content is clearly labeled and cannot be mistaken for the current query. The reference solution takes the smaller path of clearing superseded results.',
        },
      ],
      takeaways: [
        'Track intent order separately from arrival order.',
        'Invalidate pending work when input is cleared.',
        'Guard error and loading state as well as results.',
        'Use debounce for efficiency, not correctness.',
      ],
    },
    stretch: [],
  },
  {
    id: 'leap-of-faith',
    number: 4,
    version: '1.0.0',
    title: 'Leap of Faith',
    subtitle: 'Be fast. Be ready to make it right.',
    description:
      'Give likes and list moves instant feedback, then reconcile delayed or rejected writes.',
    difficulty: 'Intermediate',
    duration: '35–50 min',
    accent: '#f2a2c4',
    concepts: ['Optimistic updates', 'Rollback', 'Reconciliation'],
    story: [
      'A snappy interface does not wait for a round trip before responding to every action. Your little collection board should show a like or a list move as soon as the user asks for it.',
      'The server still has the final say. The gremlins can reject a write, delay its response, or let later intent arrive while an earlier change is unsettled. Your task is to keep the optimistic view and the confirmed state connected.',
      'Think about what each pending operation owns. A rollback that restores an entire old snapshot can erase a newer action. You may choose serialization, an operation log, or another explicit reconciliation policy that meets the contract.',
    ],
    tasks: [
      {
        id: 'leap-of-faith-1',
        title: 'Read the confirmed baseline',
        description:
          'Load the initial like state and list order. Keep a clear distinction between state confirmed by the server and state shown optimistically.',
      },
      {
        id: 'leap-of-faith-2',
        title: 'Apply intent immediately',
        description:
          'Update the visible like or list order before the write settles. Make pending state visible and do not wait for the response to provide the first feedback.',
      },
      {
        id: 'leap-of-faith-3',
        title: 'Acknowledge accepted writes',
        description:
          "Reconcile the optimistic view with the server's accepted state. Remove pending operations only after their outcomes are known.",
      },
      {
        id: 'leap-of-faith-4',
        title: 'Rollback only what failed',
        description:
          'When the server rejects a change, restore a valid state and explain the rejection. Preserve any later accepted intent or temporarily serialize actions so old snapshots cannot overwrite it.',
      },
      {
        id: 'leap-of-faith-5',
        title: 'Settle both interactions',
        description:
          'Exercise likes and moves with rejection enabled. After faults stop, the rendered state must match the server and the controls must remain usable.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Keep two meanings separate',
        body: 'What the user wants and what the server has confirmed are related but different. A pending marker makes that distinction visible without making the interface feel slow.',
      },
      {
        title: 'Rollback has a scope',
        body: 'If two operations overlap, restoring the entire snapshot from the first operation can erase the second. A simple first solution is to serialize mutations while applying each accepted click optimistically.',
      },
      {
        title: 'Confirm, then rebase',
        body: 'Store the confirmed state. Before a write, derive and show the optimistic next state. On acceptance, replace the baseline with the server response. On rejection, restore the confirmed baseline and display an error. Release the pending guard in finally.',
      },
    ],
    debrief: {
      summary:
        'Optimism is a prediction with a repair path. The repair must respect the order and ownership of user intent.',
      sections: [
        {
          title: 'A confirmed base and a pending layer',
          body: 'Representing the optimistic view as a confirmed base plus pending operations makes the reconciliation problem explicit. A small exercise can serialize writes; a busy interface may need to reapply remaining operations after each server acknowledgment.',
        },
        {
          title: 'Rollback versus compensating action',
          body: 'A rejected write can usually be removed from the pending layer. A write that already committed needs a new server operation to reverse it. Treating those cases alike can create a UI that appears repaired while the server remains changed.',
        },
        {
          title: 'Choose a concurrency policy',
          body: 'Temporarily disabling conflicting controls is a valid, understandable tradeoff here. Supporting rapid overlapping edits is a useful extension, but it requires stronger bookkeeping than a single saved before-state.',
        },
      ],
      takeaways: [
        'Show intent promptly and mark it pending.',
        'Keep a confirmed baseline.',
        'Make rollback local to the rejected operation.',
        'Reconcile with the server before calling the UI settled.',
      ],
    },
    stretch: [],
  },
  {
    id: 'gossip-tabs',
    number: 5,
    version: '1.0.0',
    title: 'Gossip Tabs',
    subtitle: 'Different windows. One shared story.',
    description:
      'Keep a counter and cart convergent when peer messages arrive late, twice, or not at all.',
    difficulty: 'Advanced',
    duration: '45–65 min',
    accent: '#b4a1f5',
    concepts: ['Convergence', 'Operation identity', 'Anti-entropy'],
    story: [
      "One tab is no longer the whole application. A second client can accept a counter increment or a cart action while your client is looking at an older state. Replacing local state with the last message you receive will eventually lose somebody's work.",
      'This browser lab uses deterministic simulated peers. Their actions appear in the timeline and travel through the same injected BroadcastChannel interface. They let you replay a conflict without opening and coordinating real browser tabs.',
      'Messages can be delayed, dropped, and duplicated. Give accepted actions stable identities, make repeated delivery harmless, and arrange a repair exchange so that a dropped notification is not permanent data loss.',
    ],
    tasks: [
      {
        id: 'gossip-tabs-1',
        title: 'Model an accepted action',
        description:
          'Give every local counter or cart action a globally distinct operation ID. Record the action before broadcasting it so repeated messages can be recognized.',
      },
      {
        id: 'gossip-tabs-2',
        title: 'Merge without replacement',
        description:
          'Merge incoming operations or durable replica state. Preserve local and remote accepted actions instead of assigning the last received scalar value over the whole model.',
      },
      {
        id: 'gossip-tabs-3',
        title: 'Make duplicates harmless',
        description:
          'Deliver an operation twice in your mental model. The second delivery must not add another increment or another cart item.',
      },
      {
        id: 'gossip-tabs-4',
        title: 'Repair dropped notifications',
        description:
          'Add a periodic state exchange or explicit synchronization step. After faults stop, every peer must be able to discover accepted actions whose first notification was lost.',
      },
      {
        id: 'gossip-tabs-5',
        title: 'Rejoin with useful history',
        description:
          'Use the documented persistence and synchronization hooks so a reconnecting client can merge known actions and catch up with peers.',
      },
      {
        id: 'gossip-tabs-6',
        title: 'Prove convergence',
        description:
          'Check that the settled counter and cart contain all accepted actions, exactly once. Inspect duplicate and recovery events in the timeline.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'The last scalar is not the whole history',
        body: 'Two clients can both read 0 and each write 1. Choosing one of those values loses an accepted increment. Preserve enough information to combine the two operations.',
      },
      {
        title: 'A set is naturally idempotent',
        body: 'Store operations in a map keyed by a stable operation ID. Merge by ID and derive the visible counter and cart from the merged set. Delivery order and duplicate delivery then stop changing the result.',
      },
      {
        title: 'Gossip needs a repair loop',
        body: 'Broadcast new operations for low latency, and periodically exchange the complete known operation set through the documented synchronization contract. Merge before rendering and persist the merged set. A dropped one-off message cannot repair itself.',
      },
    ],
    debrief: {
      summary:
        'Convergence needs both a merge rule and a delivery repair mechanism. Idempotent merge alone cannot recover information that never arrives.',
      sections: [
        {
          title: 'Operations preserve concurrent intent',
          body: "A stable set of accepted operations avoids the lost-update problem of assigning a shared counter value. The merge is insensitive to duplicate delivery and event order because an operation's identity is considered only once.",
        },
        {
          title: 'Notifications are an optimization',
          body: 'A broadcast gives peers fast updates when it arrives. A periodic reconciliation exchange repairs missed notifications and lets new peers catch up. Keep those jobs separate so a temporary messaging fault does not become permanent divergence.',
        },
        {
          title: "Know the model's limits",
          body: 'The reference approach retains operation history, which is easy to inspect but grows over time. Production designs may compact acknowledged history or use a carefully chosen CRDT. This exercise uses deterministic peers; it does not test browser-specific real-tab lifecycle behavior.',
        },
      ],
      takeaways: [
        'Give each accepted action one identity.',
        'Merge information instead of replacing snapshots blindly.',
        'Make duplicate delivery a no-op.',
        'Repair missed messages after connectivity returns.',
      ],
    },
    stretch: [
      {
        title: 'Less chatter',
        description:
          'Send only missing operations once peers have exchanged summaries. Compare message counts while preserving the same accepted action set.',
      },
      {
        title: 'Faster convergence',
        description:
          'Measure simulated time from fault recovery to agreement. Improve it without tying correctness to a very short polling interval.',
      },
      {
        title: 'Bounded history',
        description:
          'Design an explicit acknowledgment and compaction policy. Explain what information a returning peer needs before old operations can be removed.',
      },
    ],
  },
  {
    id: 'tunnel-mode',
    number: 6,
    version: '1.0.0',
    title: 'Tunnel Mode',
    subtitle: 'The network can disappear. The work cannot.',
    description:
      'Keep notes durable offline, survive a reload, and preserve a conflicting remote edit.',
    difficulty: 'Advanced',
    duration: '50–75 min',
    accent: '#78d6bc',
    concepts: ['Durable outbox', 'Offline state', 'Conflict preservation'],
    story: [
      'Your user has entered a tunnel. They keep typing. The app should keep accepting their work, even though there is no server connection to acknowledge it.',
      "The gremlins will disconnect the simulated network, interrupt a sync, and introduce another client's edit. A green Saved label is now a promise about durability. Only show it once the local copy can survive the runner's reload boundary.",
      'The lab provides a durable storage adapter for the simulated client. It is deliberately separate from transport. Use it for the note and the pending sync operation, then reconcile with the server when communication returns. Conflicting edits must remain inspectable instead of silently overwriting one another.',
    ],
    tasks: [
      {
        id: 'tunnel-mode-1',
        title: 'Save before you acknowledge',
        description:
          'Persist each accepted note edit locally before claiming it is saved. Keep the visible text responsive when the server is unreachable.',
      },
      {
        id: 'tunnel-mode-2',
        title: 'Make the outbox durable',
        description:
          'Record pending synchronization intent with the local note. Reconstruct both from durable storage after a reload instead of treating memory as the source of truth.',
      },
      {
        id: 'tunnel-mode-3',
        title: 'Retry without duplicating intent',
        description:
          'Use a stable identity for a queued write. Retry unsettled writes after network recovery, keeping pending state until you know the outcome.',
      },
      {
        id: 'tunnel-mode-4',
        title: 'Detect the competing edit',
        description:
          "Include the note's base version when saving. Treat the documented conflict response as a request to reconcile, not as permission to overwrite the newer remote text.",
      },
      {
        id: 'tunnel-mode-5',
        title: 'Preserve both versions',
        description:
          'Keep local and remote text available in the conflict presentation or submit an explicit merged version. Make it clear what is local, what is remote, and what has synchronized.',
      },
      {
        id: 'tunnel-mode-6',
        title: 'Survive the tunnel',
        description:
          'Run the offline and reload scenario, then let the connection recover. Verify the accepted text survives and the pending queue eventually settles without erasing the conflict.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Separate durable from synchronized',
        body: 'A local save can succeed while a network sync cannot. Use different status labels for saved on this device, syncing, and synced. Acknowledge the local edit only after writing it to the durable adapter.',
      },
      {
        title: 'The queue is part of your data',
        body: 'If the note survives but its pending operation does not, reloading offline can leave the newest note permanently unsynchronized. Store the pending identity, base version, and content together with the local state.',
      },
      {
        title: 'A conflict is information',
        body: 'When the server reports a newer version, retain your local text and the returned remote text. Save that conflict locally, present both, and retry only after applying an explicit merge policy. Never erase the local branch just because another version arrived later.',
      },
    ],
    debrief: {
      summary:
        'Offline support starts with local durability. Reconnection is a reconciliation problem, not just a signal to repeat the last fetch.',
      sections: [
        {
          title: 'Acknowledge the boundary you actually crossed',
          body: 'Saved locally and synchronized with the server are different facts. The reference solution persists local text and queue metadata before acknowledging an edit, then changes the sync status only when a remote result is known.',
        },
        {
          title: 'Versions make conflicts observable',
          body: "A base version lets the server detect that a write was built from stale data. Retaining both branches preserves information while the UI or a declared merge policy resolves the conflict. Blind last-write-wins assignment would discard a person's edit.",
        },
        {
          title: 'Durability needs a defined storage model',
          body: 'The runner models a durable per-client store and reload boundary so checks can be replayed. A production notes app would also need to handle real storage quotas, persistence permissions, schema migrations, and browser shutdown behavior.',
        },
      ],
      takeaways: [
        'Persist before acknowledging an edit.',
        'Persist the outbox as well as the document.',
        'Keep retry identities stable.',
        'Preserve both sides of a detected conflict.',
      ],
    },
    stretch: [
      {
        title: 'Compact the outbox',
        description:
          'Coalesce superseded unsent edits while preserving accepted content and any operation whose commit status is still unknown.',
      },
      {
        title: 'A better merge',
        description:
          "Replace the reference solution's explicit preservation policy with a more helpful merge. Keep both source versions available until the merge is accepted.",
      },
      {
        title: 'Fewer writes',
        description:
          'Measure durable-write and network counts. Reduce redundant work without weakening the promise that an acknowledged edit survives reload.',
      },
    ],
  },
  {
    id: 'the-firehose',
    number: 7,
    version: '1.0.0',
    title: 'The Firehose',
    subtitle: 'Everything, exactly once, in order.',
    description:
      'Turn a noisy live stream into an ordered feed without making the input feel stuck.',
    difficulty: 'Advanced',
    duration: '45–70 min',
    accent: '#f4a475',
    concepts: ['Deduplication', 'Gap recovery', 'Backpressure'],
    story: [
      'A socket connects your UI to a live event stream. The gremlins send bursts, repeat old messages, omit a sequence number, and reconnect at inconvenient moments. Appending every received payload is enough to make a feed, but not enough to make a correct one.',
      'Each event has a stable identity and sequence. Use those fields to recover order and discover gaps. A history endpoint gives you a repair path when a notification never arrives.',
      'Correctness and responsiveness are reported separately. Preserve every event in the required feed while keeping the scratch input usable. Rendering every intermediate state can cost more than receiving the data itself.',
    ],
    tasks: [
      {
        id: 'the-firehose-1',
        title: 'Read the stream envelope',
        description:
          'Connect through the documented WebSocket wrapper. Track stable message IDs and sequence numbers instead of relying on arrival position.',
      },
      {
        id: 'the-firehose-2',
        title: 'Deduplicate before rendering',
        description:
          'Store events by stable identity. A repeated event must not produce another visible row or advance the accepted count twice.',
      },
      {
        id: 'the-firehose-3',
        title: 'Keep order explicit',
        description:
          'Render records in ascending sequence order. Detect missing sequence numbers rather than treating a later arrival as evidence that earlier events never existed.',
      },
      {
        id: 'the-firehose-4',
        title: 'Fill the gaps',
        description:
          'Use the history API to reconcile after a gap or reconnect. Merge recovered history through the same deduplication path as socket deliveries.',
      },
      {
        id: 'the-firehose-5',
        title: 'Protect interaction time',
        description:
          "Keep the Draft field responsive during bursts. Batch derived view updates if useful; avoid replacing the focused input or clearing the user's text.",
      },
      {
        id: 'the-firehose-6',
        title: 'Check the final ledger',
        description:
          'After recovery, verify the visible feed contains every expected event once and in sequence. Compare input-response and rendering metrics separately from correctness.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Arrival position is not sequence',
        body: 'Keep a map of known events. The server sequence determines order; the map key determines identity. Derive the rendered list from those two facts.',
      },
      {
        title: 'The socket is not a ledger',
        body: 'A live notification channel can miss an event. Use the history endpoint after connection or reconnect, and when you detect a gap. Feed history and live events into the same merge function.',
      },
      {
        title: 'Coalesce presentation work',
        body: 'Ingest events immediately into a map, schedule at most one pending render, and sort once for that render. Keep the Draft input independent from feed updates. Reconciliation can run periodically without rebuilding the entire page.',
      },
    ],
    debrief: {
      summary:
        'A live channel makes data timely; a repairable event model makes it trustworthy. Rendering can then run at a pace the browser can sustain.',
      sections: [
        {
          title: 'One ingestion path',
          body: 'Duplicate, delayed, recovered, and live events all go through the same idempotent merge. That prevents reconnect and history code from becoming separate sources of ordering bugs.',
        },
        {
          title: 'Recover from a cursor you can justify',
          body: 'The greatest sequence seen is not necessarily the greatest contiguous sequence received. A gap-aware cursor or a full reconciliation request can discover omitted records that a naive maximum cursor would skip forever.',
        },
        {
          title: 'Batch work without dropping information',
          body: 'Coalescing view updates can improve responsiveness while retaining every event in the model. Performance numbers depend on actual browser scheduling, so this first version reports them separately from deterministic behavior checks.',
        },
      ],
      takeaways: [
        'Use stable IDs for deduplication.',
        'Use sequence numbers for order.',
        'Repair gaps through durable history.',
        'Batch renders while preserving the underlying events.',
      ],
    },
    stretch: [
      {
        title: 'Fewer long tasks',
        description:
          'Compare repeated runs and reduce large render batches while preserving ordering and complete input text. Treat timing as a measured result, not a seeded guarantee.',
      },
      {
        title: 'Smaller retained state',
        description:
          "Explore a bounded rendered window with an explicitly accessible history. Preserve the exercise's required complete event evidence before claiming a pass.",
      },
      {
        title: 'Smarter recovery',
        description:
          'Fetch missing ranges or reconcile from the highest contiguous sequence instead of repeatedly downloading the whole history.',
      },
    ],
  },
  {
    id: 'all-together-now',
    number: 8,
    version: '1.0.0',
    title: 'All Together Now',
    subtitle: 'A small board. A distributed system.',
    description: 'Build a collaborative task board that survives the gremlins working together.',
    difficulty: 'Boss',
    duration: '75–110 min',
    accent: '#d9b4fa',
    concepts: ['Operation logs', 'Durable intent', 'System design'],
    story: [
      'Your final assignment is a collaborative task board. People add cards and complete work while the connection falters and another client makes changes. All the small promises from earlier chapters now need to hold at the same time.',
      'The lab uses a simulated server and deterministic remote collaborator. Accepted operations have identities. Network requests can fail or lose their acknowledgments, and live notifications can arrive out of order or more than once.',
      'Design the flow before adding more conditionals. Decide what is durable, what is confirmed, what is merely optimistic, and how a recovered server snapshot combines with local pending work. The final check should tell a coherent story from intent to settled board.',
    ],
    tasks: [
      {
        id: 'all-together-now-1',
        title: 'Define the operation boundary',
        description:
          'Represent each create and completion action with a stable operation ID. Keep task identity separate from the identity of a particular mutation.',
      },
      {
        id: 'all-together-now-2',
        title: "Persist the user's intent",
        description:
          'Write local pending operations to the durable adapter before acknowledging them. Restore the outbox when the simulated client restarts.',
      },
      {
        id: 'all-together-now-3',
        title: 'Project an optimistic board',
        description:
          'Render confirmed tasks plus pending local operations so accepted actions appear immediately. Mark unsynchronized work clearly.',
      },
      {
        id: 'all-together-now-4',
        title: 'Retry safely',
        description:
          'Send unsettled operations with their original identities. An acknowledgment lost after commit must not create a duplicate card or apply a completion twice.',
      },
      {
        id: 'all-together-now-5',
        title: 'Merge collaborator updates',
        description:
          'Ingest remote snapshots and notifications without dropping local pending work. Deduplicate repeated records and maintain a stable task order.',
      },
      {
        id: 'all-together-now-6',
        title: 'Repair after disconnection',
        description:
          'Reconcile with the authoritative board after faults stop. Keep retrying pending work until its outcome is known, then remove only acknowledged operations.',
      },
      {
        id: 'all-together-now-7',
        title: 'Explain the settled state',
        description:
          'Run several seeds, inspect the first failing invariant, and account for every accepted action in the final board. Use the debrief to describe the tradeoffs of your design.',
      },
    ],
    invariants: [],
    api: [],
    uiContract: [],
    hints: [
      {
        title: 'Reuse the small guarantees',
        body: 'Once Only gives you retry identity. Leap of Faith gives you a confirmed base plus pending layer. Tunnel Mode gives you a durable outbox. The Firehose gives you idempotent ingestion and recovery.',
      },
      {
        title: 'Do not replace optimism with an old snapshot',
        body: 'Keep confirmed server tasks separately from pending local operations. Whenever a new snapshot arrives, derive the visible board by replaying still-pending operations over that snapshot.',
      },
      {
        title: 'One reconciliation loop',
        body: 'Persist operations as they are accepted. In a serialized loop, send the oldest pending operation with its stable ID, accept the returned server state, and remove only that acknowledged operation. Refresh remote state periodically, then project remaining pending operations. Feed notifications into the same reconciliation path.',
      },
    ],
    debrief: {
      summary:
        'The reliable board is a set of explicit boundaries: durable local intent, idempotent server effects, replayable pending state, and a repair path for missing information.',
      sections: [
        {
          title: 'Separate authorities',
          body: 'Local storage owns the promise that accepted work survives a restart. The server owns committed shared state. The rendered board combines those facts while pending operations bridge the gap. A single undifferentiated tasks array makes those responsibilities hard to maintain.',
        },
        {
          title: 'Build one path for recovery',
          body: 'Routine polling, reconnect, lost acknowledgments, and duplicate notifications should converge on a small number of merge and retry functions. Every extra special path creates another place where identities or pending operations can be forgotten.',
        },
        {
          title: 'What a passing run establishes',
          body: 'A pass establishes the documented invariants for the recorded scenario and seed. It does not prove every possible application behavior. More seeds, targeted regressions, and independently reviewed protocols strengthen confidence. Real authentication, authorization, storage durability, and multi-user infrastructure remain separate production concerns.',
        },
      ],
      takeaways: [
        'Persist intent before acknowledging it.',
        'Keep task and operation identities distinct.',
        'Render confirmed state plus pending operations.',
        'Use one idempotent merge path.',
        'Provide a repair mechanism for every lossy channel.',
      ],
    },
    stretch: [
      {
        title: 'Use the network carefully',
        description:
          'Replace full refreshes with versioned deltas while retaining a recovery route when the cursor becomes stale.',
      },
      {
        title: 'Converge sooner',
        description:
          'Measure time from the end of faults to an empty outbox and an agreed board. Reduce delay without retry storms.',
      },
      {
        title: 'Write your design note',
        description:
          'Document each invariant, its authority, and the evidence that settles it. Describe one scenario your implementation intentionally does not support yet.',
      },
    ],
  },
];
