# Architecture

Glitch Gremlins is a browser-based frontend correctness lab. Its website is a Next.js App Router application. A separate static application executes learner code and drives deterministic fault scenarios.

## Workspace layout

| Path                  | Responsibility                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `apps/web`            | Navigation, challenge map, workbench, code editing, local persistence, replay, and results.      |
| `apps/runner`         | Sandboxed preview, DOM-based scenario driver, mocked browser transports, and invariant results.  |
| `packages/curriculum` | Versioned lesson content, API/UI contracts, React and vanilla starters, and reference solutions. |
| `packages/engine`     | Shared protocol types, seeded randomness, virtual scheduler, backend state, and fault behavior.  |
| `packages/compiler`   | Worker-based virtual filesystem bundling and execution-guard instrumentation.                    |
| `scripts`             | Asset builds, local two-origin serving, and process lifecycle management.                        |
| `tests`               | Browser integration and seed-sweep verification.                                                 |

## Compile and run

1. The workbench reads the current entry filename and source-file map. Edits are persisted locally by the website.
2. `compileProject({ entry, files })` sends the project to a dedicated Web Worker. Learner source is never sent to a compilation server.
3. The compiler validates file count/size, resolves only local imports plus the bundled React modules, adds AST-based loop/function guards, and bundles with esbuild's WebAssembly API.
4. The compiler returns JavaScript, CSS, and warnings. CSS imports become a separate style payload. Diagnostics retain learner filenames and line/column information.
5. The website loads the separately hosted runner in an iframe with `allow-scripts allow-forms`, without `allow-same-origin`. Form event processing is needed for ordinary React/DOM submit handlers; the runner CSP blocks form navigation. The runner announces readiness; the website sends a fresh session, compiled code, challenge, seed, fault configuration, and run mode.
6. The runner installs its mock transports and virtual timer API, mounts the learner bundle through a Blob script, records events and UI snapshots, and optionally drives the automated scenario.
7. The website accepts messages only from the current iframe and session. It renders checks, metrics, and a replay timeline from those messages.

The compiler supports local `.ts`, `.tsx`, `.js`, `.jsx`, `.css`, and `.json` files. Extensionless local imports and local `index` modules resolve. Runtime package downloads and arbitrary remote imports are intentionally unsupported. TypeScript is transpiled for execution; this is not a complete TypeScript language server or semantic type-checker.

The self-hosted React vendor exposes `React`, `ReactDOMClient`, `ReactDOM`, `JSXRuntime`, and `JSXDevRuntime` through a runner global. Small compiler shims translate React imports to those objects. This keeps dependency versions consistent, avoids runtime CDN access, and excludes React's internal implementation from learner-code loop instrumentation.

The website's response headers restrict frame destinations to the configured runner origin. This embedding policy continues to apply when a learner document tries to navigate its own iframe. The runner's own policy separately restricts scripts, connections, forms, and other resources inside that document. Replay uses inert sandboxed `srcdoc` frames, which remain compatible with the embedding policy. See [security.md](security.md) for the boundaries and their regression checks.

## Deterministic faults

The engine derives fault choices from a seed and schedules deliveries against a virtual clock. Equal-time events retain insertion order. Tests can advance modeled outages and retry windows without waiting for their full wall-clock duration.

The repeatability promise applies to the **fault schedule and event order**, given the same challenge version, source, seed, and toggles. It does not promise identical browser rendering, wall-clock timing, or hardware performance. Changes to learner request behavior can change the sequence of faults consumed from the seeded generator. Performance observations are separate from correctness results.

The mock backend exists in the runner. Requests never reach a production payment or storage system. `fetch`, WebSocket, and BroadcastChannel behavior are wrapped for the challenge; this version does not register a service worker to intercept arbitrary browser traffic. The opaque iframe origin and network-denying CSP are compatible with this wrapper-based model.

## What checks measure

Checks drive the actual learner DOM and observe backend/transport outcomes. They use the documented accessible control names, roles, and a small set of test IDs. Passing is based on resulting behavior, not keyword searches in source or recognition of the reference solution.

Each invariant result includes a title, outcome, explanation, and optional event reference. The timeline separates user actions, network events, UI observations, and system messages. Failures can therefore point to the observation where the check first detected a violation. Saved snapshots are evidence of past UI state; opening them must not execute their scripts or event handlers.

The later chapters use modeled peer activity, connections, and reloads inside the deterministic harness. A modeled reload tears down the learner mount and timers while preserving the simulated durable store and backend. This is useful for repeatable protocol exercises, but does not substitute for testing a production application across real browser tabs, process crashes, storage implementations, or real sockets.

## Content and progression

Each challenge has a stable slug and version, a story, explicit task checkpoints, invariants, API and UI contracts, layered hints, a debrief, optional stretch goals, and two source-project variants. React + TypeScript is the default; vanilla TypeScript is equally checkable.

Reference solutions are public source. The UI's deliberate reveal action is a learning aid, not a secrecy mechanism. The workbench preserves learner work before replacing it with a solution and records whether assistance was used.

Progress is a convenience for an individual learner on one browser. It is not a signed credential, authoritative grade, or leaderboard record. Accounts, cross-device sync, a local grading CLI, additional framework starters, public replay links, and rankings are outside this first version.

## Build boundaries

The website's Next.js build consumes its own generated compiler assets from `public/runtime`. The runner's build produces plain static files in `apps/runner/dist`. Both deployments share the lockfile and packages but need independent origins. See [deployment.md](deployment.md).

## Implementation references

- [Next.js App Router](https://nextjs.org/docs/app).
- [esbuild's browser WebAssembly API](https://esbuild.github.io/api/#browser).
- [Babel standalone for in-browser user-code transforms](https://babeljs.io/docs/babel-standalone/).
- [Vercel monorepo deployment](https://vercel.com/docs/monorepos).
