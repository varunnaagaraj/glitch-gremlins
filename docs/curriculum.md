# Glitch Gremlins curriculum

The first curriculum contains eight complete chapters, 44 task checkpoints, 25 observable invariants, and 24 optional hints. Every chapter has a React + TypeScript project and a vanilla TypeScript project, each with a deliberately incomplete starter and a working reference implementation. This produces 32 editable source projects.

The chapter text is original. The sequence is inspired by the idea of learning correctness through controlled failure; it does not reuse another project's challenges, wording, or code.

## Chapter sequence

| Chapter             | Tasks | Invariants | The question it teaches                                            | Reference approach                                                                                  |
| ------------------- | ----: | ---------: | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| 1. Echo             |     4 |          3 | What can the interface honestly say while a request is unresolved? | Explicit pending, success, and error states; HTTP status checks; cleanup on every outcome.          |
| 2. Once Only        |     5 |          3 | Did the operation fail, or did its acknowledgment disappear?       | One persisted intent key, idempotent retries, and status lookup.                                    |
| 3. Last Word        |     5 |          3 | Does this response still belong to what the user wants now?        | Monotonic request generation, response ownership checks, and cancellation.                          |
| 4. Leap of Faith    |     5 |          3 | What needs to happen when an optimistic prediction is rejected?    | Confirmed baseline, serialized optimistic writes, and scoped rollback.                              |
| 5. Gossip Tabs      |     6 |          3 | How do concurrent clients agree without losing accepted actions?   | Operation identities, idempotent union, a durable outbox, and reconciliation.                       |
| 6. Tunnel Mode      |     6 |          3 | What does “saved” promise when the network is absent?              | Synchronous local durability, a persisted pending write, version conflicts, and preserved branches. |
| 7. The Firehose     |     6 |          4 | How can an unreliable stream produce a complete ordered feed?      | Stable event IDs, a contiguous cursor, history repair, and batched presentation.                    |
| 8. All Together Now |     7 |          3 | How do these guarantees compose into one usable application?       | A durable operation queue projected over a versioned confirmed snapshot.                            |

Tasks are a teaching sequence, not a separate automatic grade for each checkbox. The checker evaluates the chapter's behavioral invariants. Chapters five through eight also contain nonblocking stretch exercises about convergence, message counts, retained state, or rendering work.

## Source layout

`packages/curriculum/src/types.ts` defines the public content contract. `content.ts` contains the stories, tasks, hints, debriefs, and stretch targets. `contracts.ts` contains the endpoint descriptions, accessible UI contracts, and invariant IDs. `index.ts` assembles each challenge with its source projects and exports:

- `challenges` and `CHALLENGES`: the ordered list of eight chapters;
- `challengeById`: a map keyed by the stable chapter slug;
- `getChallenge(id)` and `getChallengeById(id)`: optional lookup helpers;
- `Challenge`, `ChallengeId`, `Template`, `SourceFiles`, and `SourceProject`: shared TypeScript types.

The source strings are organized in `early-sources.ts`, `distributed-sources.ts`, and `final-sources.ts`. `scaffold.ts` supplies a small observable store, runtime types, styles, and the React entry point.

Each learner project has these editable files:

| File             | Responsibility                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| `src/model.ts`   | The chapter's protocol, state transitions, network calls, and persistence. This is the recommended starting file. |
| `src/store.ts`   | A small immutable-snapshot observable store, a virtual-timer wait helper, and a storage reader.                   |
| `src/gg.ts`      | Type declarations for the lab's runtime adapters.                                                                 |
| `src/styles.css` | The preview's presentation. Appearance is not graded.                                                             |
| `src/App.tsx`    | React template: accessible rendered UI subscribed through `useSyncExternalStore`.                                 |
| `src/main.tsx`   | React template: mount the application into the runner's `#root`.                                                  |
| `src/main.ts`    | Vanilla template: construct accessible DOM, attach actions, and update the view.                                  |

Both templates use the same behavioral model for a given starter or solution. The checker never reads that model or searches its source for an implementation pattern. It interacts with the learner's rendered UI and compares the observed state with the mock backend's accepted effects.

Learners may replace the model, store, or view. They must retain the documented accessible controls and the few test attributes used to observe results. The project compiler permits local files, React's supplied runtime, and browser APIs; arbitrary npm dependencies are not fetched by a learner project.

## Runtime boundary

The runner installs the following before evaluating learner code:

```ts
interface GremlinRuntime {
  readonly clientId: string;
  now(): number;
  uniqueId(): string;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  log(message: string): void;
}

declare const window: Window & { gg: GremlinRuntime };
```

Learner code uses normal `fetch`, `WebSocket`, `BroadcastChannel`, and timer APIs. Their adapters run against the lab's seeded scheduler and simulated backend. The reference implementations avoid outside network calls and use `gg.uniqueId()` rather than wall-clock time to identify accepted operations.

`gg.storage` is the durable storage model for a simulated client. It is distinct from the workbench's locally saved source files and chapter progress. A simulated reload discards learner memory and timers, then re-evaluates the source bundle while retaining the modeled durable store and server state.

The multiplayer exercises use deterministic simulated peers, disclosed in their stories and preview descriptions. They do not open real browser tabs or claim to validate browser-specific tab suspension, process lifetimes, or storage eviction. Their purpose is to make operation ordering, duplicate delivery, dropped notifications, and repair repeatable.

## Chapter contracts

The UI in `contracts.ts` is the authoritative learner-facing description. These are the core endpoint and DOM bindings:

| Chapter          | Mock APIs                                                                                               | Required controls and observable regions                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Echo             | `POST /api/echo` with `{ message }`                                                                     | Message input; Send message button; busy feedback; error alert; `echo-reply`.                                              |
| Once Only        | `POST /api/charges` with `{ amount: 10, key }`; `GET /api/charges?key=...`                              | Pay $10 button; `payment-status`; optional Retry payment button.                                                           |
| Last Word        | `GET /api/search?q=...`                                                                                 | Search input; `results` with the visible result set's `data-query`; optional `data-stale="true"`.                          |
| Leap of Faith    | `GET /api/state`; `POST /api/like` with `{ liked }`; `POST /api/order` with `{ ids }`                   | Like idea button with `aria-pressed`; Move Gamma first button; `items` with comma-separated `data-order`; rejection alert. |
| Gossip Tabs      | `GET /api/shared`; `POST /api/shared` with `{ operation }`; `BroadcastChannel('gg-tabs')`               | Increment and Add apple buttons; numeric `counter`; item names in `cart`.                                                  |
| Tunnel Mode      | `GET /api/note`; `PUT /api/note` with `{ text, baseVersion, operationId }`                              | Note textarea; `sync-status`; `conflicts` preserving both text branches.                                                   |
| The Firehose     | `WebSocket('/stream')`; `GET /api/feed?after=...`                                                       | Draft input; `feed` containing rows with numeric `data-seq`.                                                               |
| All Together Now | `GET /api/board`; `POST /api/board/operations`; `BroadcastChannel('gg-board')` or `WebSocket('/board')` | Task title input; Add task button; `board`; `task-TASKID` rows and checkboxes named by their task title.                   |

The `echo-reply`, `payment-status`, and other named regions in the table use `data-testid`. Controls are primarily located through accessible names and roles. Test attributes identify application state that has no equally small accessible selector; they do not prescribe the visual layout.

### Deliberate starter mistakes

The starters are usable enough to expose their failure, but they should not pass the full default check:

- Echo handles only a successful reply and does not expose the complete pending/error lifecycle.
- Once Only creates a new idempotency key for each HTTP attempt and treats a missing acknowledgment as failure.
- Last Word commits every response in arrival order.
- Leap of Faith applies optimistic changes but never repairs a rejected write.
- Gossip Tabs treats each delivery as a new operation and has no repair exchange for dropped notifications.
- Tunnel Mode acknowledges an in-memory edit as saved and cannot reconstruct its outbox after reload.
- The Firehose appends socket payloads in arrival order without deduplication, backfill, or reconnect.
- All Together Now lacks a durable retry queue and a reconciliation loop for remote changes.

These are teaching mistakes, not recommended application patterns. Hints progress from the concept to the relevant state representation and then to the shape of a possible implementation.

### Reference choices and tradeoffs

The examples favor readable, inspectable algorithms over production-scale optimizations:

- Payment recovery makes a bounded sequence of attempts. If it cannot establish the outcome, it presents the result as unconfirmed and retains the same intent for the next attempt.
- The optimistic collection serializes conflicting writes. It gives immediate feedback while avoiding overlapping snapshot rollback. The debrief explains how an operation layer can support more concurrency.
- Shared state retains an operation set and periodically reconciles with an authoritative accepted set. Its history grows, making compaction a meaningful stretch exercise.
- The notes app visibly preserves both branches of a conflict and synchronizes the local branch against the newer version. It does not claim to implement a semantic text merge or a production collaborative text algorithm.
- The feed repairs from its highest contiguous sequence, so observing a later sequence cannot hide an earlier gap. View updates are batched with a short virtual timer.
- The board retains a versioned confirmed snapshot separately from its durable pending operations. A stale response cannot replace a newer snapshot, and confirmed effects are removed from the queue by operation ID.

The reference solutions are available through the workbench's explicit reveal flow. Revealing a solution must preserve the learner's prior project so that inspection is reversible. Passing a check and using a solution are separate pieces of user progress; neither should be inferred from source text.

## Validation

Run the included source-project validation with:

```bash
npx vitest run packages/curriculum/test/projects.test.ts
```

It compiles all 32 projects through the same bundling and instrumentation path used by the browser editor and checks each project's TypeScript in strict mode. This catches unsupported imports, malformed TSX, missing files, and type errors in the actual editable strings.

Behavioral validation belongs to the runner's scenario and seed suites. For each chapter, test both templates against the same scripted actions. The reference should pass while the deliberately wrong starter fails at least one relevant invariant. Replaying a seed should reproduce the fault schedule and order, while browser frame timing remains a separate measurement.

The PRD's release target of 1,000 random seeds per reference solution is a distinct quality gate. A few successful examples or a compilation pass must not be reported as satisfying that target. Record the tested seed range, template, browser, and run result when executing a full sweep.

## Changing a chapter

1. Keep the stable chapter slug unless it is genuinely a new challenge.
2. Update the version when changing the learner's API, invariant meaning, or saved source expectations.
3. Update the narrative, tasks, contract, starter, and reference together.
4. Coordinate any endpoint or observable DOM change with `packages/engine`.
5. Compile and typecheck both starter and solution in both templates.
6. Run behavioral checks on the references and targeted wrong solutions, then replay any failing seed.
7. Add a compatibility note when an older saved learner project needs to be reset or migrated.

No grade should depend on an exact variable name, import, source token, or copied reference implementation. A different implementation that satisfies the same observable behavior should pass.
