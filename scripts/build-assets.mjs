import { build } from 'esbuild';
import { mkdir, copyFile, cp, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const only = process.argv[2];
const webAssets = resolve(root, 'apps/web/public/runtime');
const runnerAssets = resolve(root, 'apps/runner/dist');

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

const common = {
  bundle: true,
  platform: 'browser',
  target: ['es2022'],
  format: 'iife',
  minify: true,
  sourcemap: true,
  logLevel: 'info',
  define: { 'process.env.NODE_ENV': '"production"' },
};

if (!only || only === '--web') {
  await mkdir(webAssets, { recursive: true });
  await build({
    ...common,
    entryPoints: [resolve(root, 'packages/compiler/src/worker.ts')],
    outfile: resolve(webAssets, 'compiler-worker.js'),
  });
  await copyFile(require.resolve('esbuild-wasm/esbuild.wasm'), resolve(webAssets, 'esbuild.wasm'));
}

if (!only || only === '--runner') {
  await mkdir(runnerAssets, { recursive: true });
  await build({
    ...common,
    entryPoints: [resolve(root, 'scripts/vendor-entry.ts')],
    outfile: resolve(runnerAssets, 'vendor.js'),
  });
  await build({
    ...common,
    entryPoints: [resolve(root, 'apps/runner/src/main.ts')],
    outfile: resolve(runnerAssets, 'runner.js'),
  });
  await copyFile(resolve(root, 'apps/runner/index.html'), resolve(runnerAssets, 'index.html'));
  const publicDirectory = resolve(root, 'apps/runner/public');
  if (await exists(publicDirectory)) await cp(publicDirectory, runnerAssets, { recursive: true });
}

if (only && only !== '--web' && only !== '--runner') {
  throw new Error(`Unknown asset target ${only}. Use --web, --runner, or no argument.`);
}
