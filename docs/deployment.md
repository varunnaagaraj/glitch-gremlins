# Run and deploy Glitch Gremlins

The project has two applications in one npm workspace: the Next.js website and a static, separately hosted learner-code runner. No database, account provider, API key, paid service, or server-side learner-code execution is required.

## Local development

Use Node.js 22 or newer and npm. The lockfile is the dependency source of truth.

```sh
npm ci
npm run dev
```

Open <http://localhost:3000>. The runner listens on <http://localhost:3001>. The development command builds the on-device compiler, copies its WebAssembly binary, builds the runner and its React vendor, and starts both servers. Next.js watches website changes; changes to compiler/engine/runner source rebuild their assets. After a runner rebuild, run the preview again or reload the workbench.

Press Ctrl+C once to stop both processes. `PORT` and `RUNNER_PORT` can change the ports; when changing the runner port, also configure `NEXT_PUBLIC_RUNNER_URL` for the website. Both servers bind to `127.0.0.1` by default. Set `WEB_HOST` and `RUNNER_HOST` deliberately if you need access from another device; then use the corresponding reachable runner origin. The supplied Next.js scripts disable framework telemetry with `NEXT_TELEMETRY_DISABLED=1`.

## Check a production build locally

Create `apps/web/.env.local` before building:

```dotenv
NEXT_PUBLIC_RUNNER_URL=http://localhost:3001
```

The production build intentionally has no localhost fallback. This value is compiled into the browser bundle, so setting it only when starting the production server is too late.

```sh
npm run typecheck
npm test
npm run build
npm start
```

`npm start` serves the compiled website and static runner on the same two local ports. It reports a missing production build instead of silently falling back to development.

Use the deployed runner's HTTPS origin instead of the local value when configuring Vercel. Do not commit `.env.local`.

Useful individual commands:

| Command                                  | Purpose                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------- |
| `node scripts/build-assets.mjs --web`    | Build the compiler worker and copy the local WebAssembly binary.                       |
| `node scripts/build-assets.mjs --runner` | Build the sandbox's HTML, runtime, and React vendor.                                   |
| `node scripts/serve-runner.mjs`          | Serve an existing runner build.                                                        |
| `npm run test:e2e`                       | Run the browser integration suite. Install Playwright's browsers first.                |
| `npm run test:seeds`                     | Run the browser seed-sweep suite. See that suite's configuration for its sample count. |

## Deploy two projects to Vercel

Push this repository to the GitHub repository you want to maintain. Then import the **same repository twice** in Vercel. This is Vercel's standard [monorepo deployment model](https://vercel.com/docs/monorepos).

Enable **Include source files outside of the Root Directory in the Build Step** for both projects because their source imports shared packages and their build scripts live at the repository root. See the [Vercel monorepo FAQ](https://vercel.com/docs/monorepos/monorepo-faq).

The included application-level `vercel.json` files supply the install/build commands and output directory. Select the root directory and framework below, and enable shared-source access as described above. Use these settings:

| Setting          | Website project                                                                                     | Runner project                                 |
| ---------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Suggested name   | `glitch-gremlins`                                                                                   | `glitch-gremlins-runner`                       |
| Root Directory   | `apps/web`                                                                                          | `apps/runner`                                  |
| Framework Preset | Next.js                                                                                             | Other                                          |
| Node.js          | 22.x or newer                                                                                       | 22.x or newer                                  |
| Install Command  | `cd ../.. && npm ci --include=dev`                                                                  | `cd ../.. && npm ci --include=dev`             |
| Build Command    | `cd ../.. && node scripts/build-assets.mjs --web && npm run build --workspace=@glitch-gremlins/web` | `node ../../scripts/build-assets.mjs --runner` |
| Output Directory | Next.js default (`.next`)                                                                           | `dist`                                         |

### Deploy the runner first

The runner serves only public static assets. Deploy it and copy its stable HTTPS production origin, for example `https://glitch-gremlins-runner.vercel.app`.

The runner must be accessible without a Vercel sign-in wall. An authentication-protected preview cannot load as the public learner iframe. Use the public production deployment or configure deployment protection appropriately for the intended audience.

Keep this origin separate from the website. Do not proxy the runner underneath the website's origin, remove the iframe sandbox, or add `allow-same-origin` to make a configuration error disappear. The runner iframe allows scripts and form event processing; its CSP separately blocks form navigation with `form-action 'none'`.

### Configure the website

Set these Vercel environment variables:

| Variable                     | Value                                                          |
| ---------------------------- | -------------------------------------------------------------- |
| `NEXT_PUBLIC_RUNNER_URL`     | The runner's HTTPS origin, with no path.                       |
| `NEXT_PUBLIC_REPOSITORY_URL` | Your public repository URL, used by the website's source link. |

Apply them to the environments you intend to use, then deploy the website. `NEXT_PUBLIC_*` values are embedded at build time; changing the runner URL requires rebuilding the website.

The website also uses `NEXT_PUBLIC_RUNNER_URL` to restrict iframe destinations through its `frame-src` response header. Use an HTTP or HTTPS origin without credentials. Missing or invalid production configuration blocks frames rather than permitting arbitrary destinations. A redirect from the runner to an unrelated sign-in or hosting origin will be blocked by this policy.

For local overrides, put variables in `apps/web/.env.local`. The website uses the local runner by default during development.

### Verify the deployment

Open a challenge, edit the starter, and run its preview. Then run the check, inspect a failure, reveal a reference solution, and run the check again. Reload the website to verify saved learner code and progress. Check the console if the sandbox does not become ready.

Deploy compatible website and runner commits together when changing the messaging protocol or challenge API. For preview branches, point the website preview at the matching runner preview rather than accidentally testing it against a different protocol version.

## Common deployment problems

| Symptom                                   | Check                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| The compiler cannot load                  | Confirm `/runtime/compiler-worker.js` and `/runtime/esbuild.wasm` return 200 on the website. Run the web asset build before `next build`.  |
| The preview never becomes ready           | Verify `NEXT_PUBLIC_RUNNER_URL`, public access to the runner, the separate origin, and runner asset responses.                             |
| Browser reports blocked script or frame   | Inspect the CSP and framing headers. The website and runner intentionally use different policies.                                          |
| Shared imports fail during Vercel build   | Enable source access outside each Root Directory and run the root workspace install.                                                       |
| A deployed URL still uses an older runner | Rebuild the website after changing `NEXT_PUBLIC_RUNNER_URL`.                                                                               |
| A check differs between versions          | Reproduce on the same challenge version, source, template, seed, and fault toggles. Rendering performance is not guaranteed deterministic. |

## Operational scope

There is no learner source-code upload endpoint. The site stores learner work and progress in browser storage, and compiles source in a local Web Worker. Deployments contain the public curriculum, starters, reference solutions, and bundled dependencies. See [security.md](security.md) for the exact sandbox and simulation boundaries.
