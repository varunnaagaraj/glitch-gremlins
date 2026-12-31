# Sandbox, privacy, and simulation boundaries

## Intended use

This is a self-study environment for source code the learner is deliberately editing. The runner isolates ordinary learner mistakes from the website and prevents normal application code from using external network services. It is not a general-purpose hostile-code execution service, a certification system, or a place to execute untrusted third-party programs automatically.

## Origin and capability separation

- Deploy the website and runner on separate origins. The iframe has `sandbox="allow-scripts allow-forms"`, without `allow-same-origin`, top navigation, popups, or download permissions. `allow-forms` enables ordinary submit event handlers; CSP `form-action 'none'` separately blocks form navigation.
- The iframe has an opaque origin. Learner code cannot read the website's DOM, cookies, or local storage through same-origin APIs.
- The runner's content security policy denies external connections, form submission, objects, and unrelated resources. It allows its own static scripts and Blob scripts because those are how the local learner bundle is executed.
- The website also sends a `frame-src` content security policy limited to the configured runner origin. An iframe can otherwise navigate its own document away from the runner and leave the runner's policy behind. The parent policy blocks that navigation before an outside request is sent. Runner URLs must use HTTP or HTTPS without embedded credentials; a missing or invalid production URL results in `frame-src 'none'`. Inert `srcdoc` replay frames remain supported.
- React and compiler dependencies are served from the two deployments. No dependency CDN is contacted when a learner runs code.
- The mock network layer is installed before the learner bundle executes. HTTP, stream, and channel activity stays within the simulation.

Messages to an opaque-origin iframe require a wildcard target origin. The website must therefore authenticate the **source window and current session identifier** for inbound result/event messages. A navigation or new run must discard old-session messages. The runner must likewise verify that initialization comes from its parent window and only accept subsequent commands for the current session.

Never put deployment credentials or other secrets in `NEXT_PUBLIC_*` variables, the runner, or challenge source. This project needs no application secrets.

## Infinite loops and resource consumption

The compiler uses an AST transform to add a guard call to every learner loop body and function body. A native-time budget interrupts common accidental synchronous loops or runaway recursion. Compilation itself runs in a Web Worker and can be terminated by the website if it exceeds its timeout. The website can replace an unresponsive preview session.

These measures are cooperative safeguards. They do not guarantee that every browser will run the iframe in a separate operating-system process. Pathological regular expressions, extremely large allocations, native operations, deliberately circumvented instrumentation, and browser defects can still consume substantial resources. A separate origin alone is not proof of process isolation. Do not claim that arbitrary malicious code can never hang a browser.

`eval` and `new Function` are not part of the supported learner API, and the runner CSP does not enable `unsafe-eval`. Dependencies cannot be fetched to work around the compiler's module allowlist.

## Boundary regression checks

`tests/e2e/runner-isolation.spec.ts` verifies the opaque-origin boundary, denied outside fetches, denied dynamic code, and interruption of an instrumented infinite loop. `tests/e2e/web-boundary.spec.ts` loads the real website, attempts a preview navigation to an intercepted dummy origin, and verifies both that the browser blocks the request and that inert replay frames still render. The dummy destination is fulfilled locally if the boundary regresses; the test sends no request to an outside service.

Run these tests with browser web security and site isolation enabled. Browser launch flags such as `--disable-web-security` would invalidate the isolation evidence. These checks cover specific boundaries; they do not establish complete containment of deliberately hostile code.

## Persistence and data

Learner source and progress are stored by the website on the local device. Clearing browser storage, switching browsers, or using a private session can remove or separate this data. There is no automatic cloud sync, source upload endpoint, or analytics SDK in this version.

The notes challenge's `gg.storage` and modeled reload are part of the exercise's simulated environment. They do not test every persistence guarantee of IndexedDB, filesystem storage, genuine page navigation, browser termination, or device power loss. Apply the learned design principles to real browser storage, then test that application in its actual environment.

The public repository includes all starter and reference code. Never paste real credentials, private customer data, or production payment details into example source or challenge inputs.

## Results and replay

The checker runs on the learner's device and is inspectable. A learner with developer tools can alter its state or results. Results are useful feedback, not evidence suitable for employment decisions, certification, or a trusted leaderboard.

DOM snapshots must be rendered as inert evidence. Do not insert snapshot HTML into the website's own live DOM. Keep replay content in an appropriately sandboxed preview or render its text representation. A snapshot is not a complete browser recording and does not preserve every browser-internal state.

## Model boundaries

The engine uses in-memory HTTP backends, wrapped sockets/channels, a virtual scheduler, modeled peers, and a modeled remount for reload exercises. It does not launch real remote services, perform charges, open an actual cross-device collaboration session, or promise byte-for-byte rendering determinism.

The original PRD's 1,000-seed-per-reference and four-browser acceptance targets are release gates. A configurable sweep is not itself evidence that those gates passed. Publish the executed command, template, seed range, browser versions, and results before making that claim. Keep timing/performance observations separate from correctness.

## Reporting a vulnerability

For a non-sensitive reproducible bug, use the repository's bug-report template and include the challenge, template, seed, and minimal code. For a potential sandbox escape or sensitive disclosure, use the repository hosting provider's private vulnerability reporting feature when the maintainer enables it. Do not include credentials or personal data in a public issue.
