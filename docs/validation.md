# Version 0.1 validation record

Verified on **December 30, 2026, America/New_York**. Some machine timestamps are December 31 in UTC; they refer to the same local validation session.

This record describes checks actually executed against the delivered Glitch Gremlins project. It distinguishes working product features, automated evidence, and compatibility or security claims that these checks do not establish.

## Results

| Check                                    | Executed result                                                                                                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean dependency installation            | `npm ci --no-fund --no-audit` completed successfully against the supplied lockfile.                                                                             |
| Application and package TypeScript       | Both project typechecks passed.                                                                                                                                 |
| Unit and content tests                   | **131 passed** across five test files.                                                                                                                          |
| Production build                         | The complete asset build and Next.js production build passed.                                                                                                   |
| Ordinary Chromium integration suite      | **48 passed, zero failed, zero flaky**; 32 opt-in seed cases were skipped in this ordinary run and executed separately below.                                   |
| Reference-solution release gate          | **16,000 passed, zero failed:** eight chapters × two templates × 1,000 seeds.                                                                                   |
| Deliberately broken starters             | **320 correctly rejected, zero unexpected passes:** 16 variants × 20 seeds. Every failed run linked its violation to a captured DOM snapshot.                   |
| Automated accessibility and layout audit | **12 desktop/mobile states** checked; zero confirmed findings in the configured WCAG A/AA rule set, with no horizontal page overflow in the checked views.      |
| Production browser smoke                 | Passed actual preview compilation, starter rejection, reference success, source backup, saved assisted progress, and production frame policy. Zero page errors. |

The machine-readable release evidence is included as `docs/engine-validation.json`. Tests, fixtures, browser harnesses, and the release workflow are included with the source; browser binaries and generated reports are not.

## Environment and method

- Node.js **24.24.0**; the repository declares Node.js **22 or newer**.
- Next.js **16.5.3**, React **19.3.1**, TypeScript **5.9.3**, and esbuild/esbuild-wasm **0.28.2**, installed from the supplied lockfile.
- Playwright **1.66.1**, axe-core **4.14.1**, and headless **Chromium 158.0.8127.0**.
- Browser web security and origin isolation remained enabled. The environment-specific browser arguments were `--no-sandbox` and `--disable-dev-shm-usage`; no `--disable-web-security` flag was used.
- The seed sweep used six browser workers; the final ordinary integration run used three. The ordinary run completed in **37.7 seconds** on the shared validation host.

This environment could install npm packages but could not retrieve the usual Playwright browser distribution. A packaged Chromium executable supplied the test browser through the documented `PLAYWRIGHT_CHROMIUM_EXECUTABLE` override. That temporary browser package and its extracted binary are excluded from the deliverable. A normal checkout can use `npx playwright install chromium`.

### Unit and content coverage

The 131 passing cases comprise:

- **64 curriculum checks:** compilation and independent strict TypeScript verification of all 32 starter/reference projects.
- **39 persistence checks:** nested saved-data validation, imports, source preservation, malformed input, backup merging, and storage failure behavior.
- **18 engine checks:** seeded scheduling, mock backend semantics, operation identity, ordering, and repeatability, including 1,000 deterministic schedule pairs.
- **10 compiler checks:** virtual project resolution, supported imports, source constraints, diagnostics, and execution-guard instrumentation.

Compilation and typechecking are supporting evidence. Behavioral success is determined separately by executing the learner programs in a browser.

### Actual learner execution

The browser harness compiles the real virtual-file projects and executes their JavaScript and CSS inside the opaque runner iframe. It drives the rendered controls and evaluates the documented UI and mock-backend invariants. Grading does not recognize reference-source strings or infer correctness from keywords.

The ordinary suite contains 32 fixed reference/starter cases, three runner isolation or manual-action probes, eight accessibility tests that visit 12 states, four product-workflow tests, and one parent-frame-boundary test. It exercises:

- Every chapter in both React + TypeScript and vanilla TypeScript.
- The browser compiler Worker, source files, rendered preview, and actual invariant results.
- Reference reveal, assisted labels, learner-source backup and restoration, and progress after reloading the website.
- Task checkpoints, hints, adding files, template switching, and portable backup export.
- Chapter filtering, responsive navigation, supporting pages, and later-chapter routes.
- Parent DOM denial, opaque iframe execution, blocked external fetches and dynamic evaluation, and an instrumented accidental infinite loop.
- Two manual peer actions in the same virtual tick remaining distinct.
- The website's frame policy blocking navigation outside the runner origin while allowing inert replay snapshots.

The final clean installation, production build, and ordinary integration suite all completed successfully in sequence.

## Seed release gate

Each chapter/template reference pair executed seeds `release-0` through `release-999`. All **16,000 executions passed**. Each deliberately broken starter executed `broken-0` through `broken-19`. All **320 executions failed as intended**, with failure evidence attached.

| Chapter          | React reference passes | Vanilla reference passes | Broken starters correctly rejected |
| ---------------- | ---------------------: | -----------------------: | ---------------------------------: |
| Echo             |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| Once Only        |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| Last Word        |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| Leap of Faith    |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| Gossip Tabs      |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| Tunnel Mode      |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| The Firehose     |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |
| All Together Now |          1,000 / 1,000 |            1,000 / 1,000 |                            40 / 40 |

The reference sweep took **393.1 seconds**. The largest recorded mounted-program check duration was **9,775 ms**. This includes mounting and checking, but excludes browser startup, downloads, and compilation. The shared host performed other project work during the sweep, so those observations are not device-independent latency guarantees. Full per-variant measurements are preserved in the JSON record.

After the reference sweep, a manual-preview-only peer-action identifier changed from virtual time to a monotonic counter. The seeded grading path did not change. The targeted manual-action regression and final ordinary browser suite passed against the final runner.

These are documented user scenarios with varied seeded fault schedules. They are not unrestricted action fuzzing, an exhaustive set of possible schedules, or a correctness proof for arbitrary learner code.

## Accessibility and responsive behavior

The automated suite uses desktop **1512 × 1120** and mobile **390 × 844** viewports. It checks the chapter map, field guide, progress, and workbench states, including results and solution-dialog interaction. It also checks page overflow and keyboard escape from the code editor.

The host UI includes labeled controls, semantic headings and groups, visible focus, keyboard-operable event replay, roving tab focus, modal focus handling, mobile-menu focus containment, and reduced-motion support. Contrast fixes cover the interface and editor syntax colors.

The audit found **zero confirmed violations** of its configured WCAG A/AA rules in the checked states. Automated analysis cannot resolve every glyph, decorative element, screen-reader interaction, or contrast context. This is not a complete manual WCAG 2.2 AA conformance assessment. User-authored interfaces inside the opaque preview are outside the host audit.

## Production smoke

After the clean production build, the paired production servers were started with the documented local environment file. A fresh browser opened Echo and verified that:

1. The production response restricts child frames to the configured runner origin.
2. Local compiler assets and the Worker produce an interactive learner preview.
3. The broken starter fails the real invariant check.
4. Revealing and loading the reference produces a passing result.
5. Assisted progress and the learner's previous source are preserved in browser storage.
6. No browser page errors occur.

This smoke check verifies the built application locally. A Vercel account deployment, live domain, repository publication, and account-specific deployment protections were not configured during this delivery.

## Reproduce the checks

From the repository root:

```sh
npm ci
npm run typecheck
npm test
cp apps/web/.env.local.example apps/web/.env.local
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:seeds
```

`test:e2e` starts the local website and runner. `test:seeds` defaults to **1,000 reference seeds and 20 starter seeds per variant**. The 32 release cases are opt-in during the ordinary integration run; their separate execution is intentional. The supplied scripts disable Next.js framework telemetry.

For a shorter development sweep:

```sh
SEED_COUNT=20 STARTER_SEED_COUNT=5 npm run test:seeds
```

A nonstandard environment can set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its installed Chromium executable. It should retain normal browser web security. Production browser behavior can be reviewed with `npm start` after the build, then opening `http://localhost:3000` and completing the six smoke steps above.

## Remaining evidence boundaries

- **Browser coverage:** Chromium was executed. Firefox, WebKit/Safari, and the Edge application were not tested in this environment.
- **Modeled transports:** HTTP uses an injected `fetch` adapter; sockets and channels use controlled wrappers. This edition does not install a Service Worker.
- **Modeled peers and reloads:** scenarios simulate other participants and replace the learner mount while retaining modeled durable storage. They do not test physical browser tabs, real device crashes, or operating-system power loss.
- **Sandbox scope:** opaque frames, separate origins, restrictive CSP, guards, and a watchdog provide layered containment. Cooperative instrumentation does not guarantee operating-system process isolation or protection against every intentionally hostile or resource-exhausting program.
- **Performance:** the interface reports observed timing and transport counters. No long-task profiler, heap benchmark, calibrated keystroke-latency score, or typical-laptop performance certification is claimed.
- **TypeScript editor scope:** syntax/import diagnostics and compilation are included; a complete in-browser TypeScript language server is not.
- **Product outcomes:** no measured completion rates, adoption metrics, learner-study outcomes, or accessibility certification are claimed.

See `docs/scope.md`, `docs/security.md`, and `docs/deployment.md` for the corresponding implementation boundaries and deployment requirements.
