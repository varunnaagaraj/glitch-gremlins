# Contributing to Glitch Gremlins

Thanks for helping make frontend failure modes easier to learn. Contributions should improve the learner's ability to reproduce a bug, understand its invariant, and verify a fix.

## Development

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

The website runs on port 3000 and the isolated runner on port 3001. Read [the architecture](docs/architecture.md), [deployment instructions](docs/deployment.md), and [sandbox boundaries](docs/security.md) before changing the runner.

Before opening a pull request:

```sh
npm run typecheck
npm test
npm run build
```

For changes to learner behavior or the workbench, run the relevant browser tests too. When browser binaries are missing, run `npx playwright install chromium` before `npm run test:e2e -- --project=chromium`.

## Adding or changing a challenge

1. Define the invariant in plain language. Describe observable behavior rather than a required implementation.
2. Add or update the content in `packages/curriculum`, including its version, API/UI contract, checkpoints, three progressively more specific hints, and debrief.
3. Supply both React + TypeScript and vanilla TypeScript source projects. Use stable IDs for operations where the exercise needs them. Keep starter bugs instructive and reproducible.
4. Add the backend behavior and deterministic fault scenarios in `packages/engine` and the DOM-based checks in `apps/runner`.
5. Drive controls by accessible role/name wherever practical. Document every required test ID. Do not grade class names, source keywords, a specific hook, or pixel appearance.
6. Test both reference templates and at least one known-wrong implementation. Preserve the failing seed as a regression case.
7. Run the seed-sweep release gate before calling the challenge launch-ready. Record the executed count, templates, browser versions, and any failures.

When changing an existing API, invariant, or fault schedule, bump its challenge version and update starter code, solutions, documentation, and tests together. A replay's seed is meaningful only in the context of the source and challenge version used to generate it.

## Scope and style

- Keep one new idea central to each chapter; split larger exercises into checkpoints.
- Let hints remain optional. Explain tradeoffs in debriefs without presenting one solution as the only valid approach.
- Use actual state/DOM/network outcomes for checks. A checker must not recognize the reference solution by source text or a hidden marker.
- Keep correctness and performance separate. No hardware-sensitive timing metric should silently block a correctness pass.
- Avoid new runtime network dependencies. Bundle assets locally and document any added license.
- Preserve keyboard use, visible focus, labeled controls, reduced-motion behavior, and readable mobile lessons.
- Keep learner source on the device. Adding sync, telemetry, or sharing requires an explicit product and privacy decision.

## Bug reports

Include the chapter, challenge version, template, seed, enabled gremlins, browser, and a minimal reproduction. Say what invariant you expected and attach the relevant event detail or exported project if it contains no sensitive information. A screenshot can help with layout bugs, but source plus a replay seed is more useful for checker failures.

## License and attribution

Contributions are accepted under the repository's MIT license. Submit original content or material you have permission to contribute. Glitch Gremlins is inspired by the failure-injection learning model of Fly.io's Gossip Glomers and is an independent, unaffiliated project. Keep the implementation, lessons, name, and artwork original.
