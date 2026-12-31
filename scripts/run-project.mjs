import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

export async function runProject(mode) {
  const children = new Set();
  const watchers = [];
  let shuttingDown = false;
  let debounce;
  let building = false;
  let dirty = false;

  const stop = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearTimeout(debounce);
    watchers.forEach((watcher) => watcher.close());
    for (const child of children) child.kill('SIGTERM');
    const timeout = setTimeout(() => {
      for (const child of children) child.kill('SIGKILL');
      process.exit(code);
    }, 3_000);
    timeout.unref();
    Promise.all(
      [...children].map(
        (child) =>
          new Promise((done) => {
            if (child.exitCode !== null) done();
            else child.once('exit', done);
          }),
      ),
    ).then(() => process.exit(code));
  };

  const launch = (args, cwd = root, required = true) => {
    const child = spawn(process.execPath, args, {
      cwd,
      stdio: 'inherit',
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
    });
    children.add(child);
    child.once('exit', (code) => {
      children.delete(child);
      if (required && !shuttingDown) stop(code || 0);
    });
    child.once('error', (error) => {
      console.error(error.message);
      if (required) stop(1);
    });
    return child;
  };

  const buildAssets = () =>
    new Promise((done) => {
      const child = launch([resolve(root, 'scripts/build-assets.mjs')], root, false);
      child.once('exit', (code) => done(code === 0));
      child.once('error', () => done(false));
    });

  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));

  if (mode === 'dev') {
    if (!(await buildAssets())) return stop(1);
  } else {
    try {
      await access(resolve(root, 'apps/web/.next/BUILD_ID'));
      await access(resolve(root, 'apps/runner/dist/index.html'));
    } catch {
      console.error('A production build is missing. Run npm run build before npm start.');
      return stop(1);
    }
  }

  launch([resolve(root, 'scripts/serve-runner.mjs')]);
  launch(
    [
      require.resolve('next/dist/bin/next'),
      mode === 'dev' ? 'dev' : 'start',
      '--hostname',
      process.env.WEB_HOST || '127.0.0.1',
      '--port',
      process.env.PORT || '3000',
    ],
    resolve(root, 'apps/web'),
  );

  if (mode === 'dev') {
    const rebuild = async () => {
      if (building) {
        dirty = true;
        return;
      }
      building = true;
      do {
        dirty = false;
        console.log('Rebuilding the local compiler and sandbox…');
        await buildAssets();
      } while (dirty && !shuttingDown);
      building = false;
    };
    for (const path of [
      'packages/compiler/src',
      'packages/engine/src',
      'apps/runner/src',
      'apps/runner/index.html',
      'scripts/vendor-entry.ts',
    ]) {
      try {
        watchers.push(
          watch(resolve(root, path), { recursive: true }, () => {
            clearTimeout(debounce);
            debounce = setTimeout(rebuild, 200);
          }),
        );
      } catch (error) {
        console.warn(`Could not watch ${path}: ${error.message}`);
      }
    }
  }
}
