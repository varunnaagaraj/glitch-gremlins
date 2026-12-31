# Glitch Gremlins

**A little chaos. A better frontend.**

Eight hands-on frontend challenges about keeping a UI correct when requests are slow, replies arrive out of order, actions repeat, and connections disappear. Write TypeScript in the browser, run your interface against a seeded fault schedule, and follow the event trail to the first violated invariant.

This repository contains the complete first browser edition: the Next.js website, separate sandbox runner, local compiler, all chapter content, and both React and vanilla TypeScript starter/reference projects. The application and curriculum are MIT licensed.

## Start locally

Requirements: **Node.js 22 or newer**, npm, and a current desktop browser.

```sh
npm ci
npm run dev
```

Open **http://localhost:3000**. The same command starts the sandbox on **http://localhost:3001**, compiles its assets, and starts the website. Both servers use loopback by default. The supplied scripts disable Next.js framework telemetry.

No database, API key, account provider, or third-party code-generation service is needed. React, editor assets, fonts, the compiler worker, and its WebAssembly binary are served by your own deployments. Learner source is compiled locally and is never sent to a compilation server.

### Production build on your computer

Create `apps/web/.env.local` from the supplied example **before** building:

```sh
cp apps/web/.env.local.example apps/web/.env.local
npm run build
npm start
```

For this local build, the example points `NEXT_PUBLIC_RUNNER_URL` at `http://localhost:3001`. For Vercel, use the separate runner's HTTPS production origin instead. Next.js embeds public environment variables at build time; setting one only when starting a production server does not update its browser bundle.

## The curriculum

All chapters are open from the start. The suggested order builds from request state to a collaborative board. There are **44 checkpoints, 25 checked invariants, 24 layered hints, and 32 source projects**: one starter and one reference solution in each of two templates for every chapter.

| #   | Chapter          | Practice                                                          | Tasks |
| --- | ---------------- | ----------------------------------------------------------------- | ----- |
| 1   | Echo             | Honest loading, success, and error states                         | 4     |
| 2   | Once Only        | Idempotency and uncertain outcomes                                | 5     |
| 3   | Last Word        | Request identity and stale search results                         | 5     |
| 4   | Leap of Faith    | Optimistic updates, rejection, and rollback                       | 5     |
| 5   | Gossip Tabs      | Operation identity and convergence with simulated peers           | 6     |
| 6   | Tunnel Mode      | Durable outboxes, modeled reloads, and preserved conflicts        | 6     |
| 7   | The Firehose     | Deduplication, sequence gaps, and stream recovery                 | 6     |
| 8   | All Together Now | A collaborative board combining durable intent and reconciliation | 7     |

Each chapter includes a story, tasks, API documentation, accessible UI contract, starter code, reference code, hints, invariant definitions, and a debrief. Larger chapters include nonblocking stretch exercises.

## What the website does

- **Challenge map:** filter and search all eight chapters; see local progress and the next suggested chapter.
- **Workbench:** edit multiple files in CodeMirror, add local source files, switch between React and vanilla TypeScript, and compile into an isolated live preview.
- **Interactive gremlins:** change the relevant fault controls while experimenting. Later chapters also expose simulated disconnect, reconnect, reload, and peer-edit actions.
- **Actual UI checks:** the checker drives accessible controls in the running learner program. It does not identify reference source, count keywords, or return prewritten success results. Every graded check runs the complete chapter profile, regardless of manual preview toggles.
- **Evidence and replay:** inspect seeded user/network/interface events, scrub recorded DOM snapshots, jump to the first invariant failure, download a replay, and rerun the same or a fresh seed.
- **Learning support:** reveal hints in layers, deliberately reveal a full solution, and read the debrief after passing. Solution-assisted work is labeled.
- **Local persistence:** save source, checkpoint marks, results, and code backups on this device. Export/import a portable JSON notebook. Failed storage writes are reported, and damaged stored data is retained for recovery.
- **Source preservation:** loading a reference solution or resetting a starter first backs up the learner's code. The editor toolbar can restore the previous version. Additional backup versions are retained in exports.

Task checkboxes are self-marked checkpoints. A chapter passes only after the browser checker reports every invariant as satisfied. A pass remains in the learning history if later experiments fail; the result panel labels older checks and source changes.

## Repository structure

```text
apps/
  web/                  Next.js App Router website
  runner/               Separate static sandbox origin
packages/
  curriculum/           Versioned chapters and editable source projects
  engine/               Seeded scheduler, mock backend, and shared protocol
  compiler/             Local esbuild Web Worker and source instrumentation
scripts/                Asset builds and paired development/production servers
tests/
  e2e/                  UI, actual learner execution, isolation, accessibility
  engine/               Determinism and backend behavior
  storage/              Notebook decoding, preservation, and quota handling
docs/                   Deployment, architecture, security, curriculum, validation
```

## Deploy on Vercel

Deploy **two projects from this repository**. The website and learner runner must have separate origins.

| Setting         | Website                                                                                             | Runner                                         |
| --------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Root directory  | `apps/web`                                                                                          | `apps/runner`                                  |
| Framework       | Next.js                                                                                             | Other                                          |
| Install command | `cd ../.. && npm ci --include=dev`                                                                  | `cd ../.. && npm ci --include=dev`             |
| Build command   | `cd ../.. && node scripts/build-assets.mjs --web && npm run build --workspace=@glitch-gremlins/web` | `node ../../scripts/build-assets.mjs --runner` |
| Output          | Default `.next`                                                                                     | `dist`                                         |

Enable **Include source files outside of the Root Directory in the Build Step** for both projects. Deploy the runner first, then set these variables on the website before building it:

```dotenv
NEXT_PUBLIC_RUNNER_URL=https://your-runner-project.vercel.app
NEXT_PUBLIC_REPOSITORY_URL=https://github.com/your-account/your-repository
```

The runner must be publicly reachable by learners. A Vercel sign-in wall on that deployment prevents it from loading in the iframe. The website does not silently fall back to running learner code on its own origin.

See [the complete deployment guide](docs/deployment.md) for local overrides, preview deployments, and troubleshooting.

## Verification

```sh
npm run typecheck
npm test
npm run build

# Install the browser used by the default integration suite:
npx playwright install chromium
npm run test:e2e

# Full reference-solution release gate (deliberately opt-in):
npm run test:seeds
```

The ordinary browser suite exercises all 16 reference projects and all 16 intentionally broken starters in a real sandbox. It also covers source editing, compiler execution, solution backup/restoration, local persistence, navigation, desktop/mobile layout, and accessibility. Security checks exercise parent-origin denial, blocked network/eval, and an instrumented runaway loop.

The seed gate checks **1,000 different seeds per chapter per template**. It reports actual browser outcomes rather than treating model-only tests or TypeScript compilation as behavioral evidence. See [the validation record](docs/validation.md) for the results and exact limits of this delivery.

If a browser is already installed in a nonstandard environment, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable. The repository's normal configuration keeps web security enabled. It does not ship a browser binary.

## The first edition's boundaries

The [PRD scope matrix](docs/scope.md) maps every F1–F14 requirement to its implementation or later milestone.

This is a complete set of browser learning exercises with explicit simulation boundaries:

- **Transport is modeled.** HTTP is an injected `fetch` adapter. WebSocket and BroadcastChannel are controlled wrappers. This version does not install a Service Worker.
- **Peers and reloads are simulated.** Later checkers model remote participants and remount the learner app while retaining modeled durable storage. They do not certify behavior between real physical tabs or after a real browser/OS crash. The chapter briefs identify this distinction.
- **Determinism covers the fault schedule and ordering.** It does not promise identical browser rendering or frame timing. Timing and transport metrics are observations, not performance pass/fail thresholds.
- **Safety is layered but bounded.** Learner code runs in an opaque iframe on a separate origin, with restrictive CSP and instrumented function/loop guards. Cooperative guard instrumentation is not a guarantee of browser process isolation or protection against every hostile program. See [security.md](docs/security.md).
- **TypeScript is compiled locally.** The editor provides syntax and completion support; the compiler reports syntax/import errors. It is not a full in-browser TypeScript language server. Starter and reference projects are independently strict-typechecked by the repository tests.
- **Browser certification is specific.** Automated verification for this delivery is recorded for Chromium. Firefox, WebKit/Safari, and Edge remain separate compatibility checks; a Chromium pass is not presented as cross-browser certification.

The CLI for learners, accounts, cloud sync, hosted result/replay sharing, Vue/Svelte templates, leaderboards, and community publishing remain later milestones. Downloadable local backups and replays are included now.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md). The [curriculum guide](docs/curriculum.md) describes source layout, endpoint and UI contracts, deliberately broken starters, reference design choices, and the release seed gate. [Architecture](docs/architecture.md) explains the compiler, runner, scheduler, and messaging boundaries.

## Inspiration and license

Inspired by the learn-through-failure approach of [Fly.io's Gossip Glomers](https://fly.io/dist-sys/). Glitch Gremlins uses original code, content, and artwork and is independent of, and unaffiliated with, Fly.io.

[MIT](LICENSE) © 2026 Glitch Gremlins contributors.
