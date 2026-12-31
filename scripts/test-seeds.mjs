import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const count = Number(process.env.SEED_COUNT || '1000');
if (!Number.isSafeInteger(count) || count < 1) {
  console.error('SEED_COUNT must be a positive integer. The release default is 1000.');
  process.exit(1);
}
console.log(`Checking ${count} seeds for each of 8 chapters in both templates.`);
const child = spawn(
  process.execPath,
  [
    require.resolve('@playwright/test/cli'),
    'test',
    'tests/e2e/seed-sweep.spec.ts',
    ...process.argv.slice(2),
  ],
  {
    cwd: resolve(dirname(fileURLToPath(import.meta.url)), '..'),
    stdio: 'inherit',
    env: {
      ...process.env,
      SEED_COUNT: String(count),
      STARTER_SEED_COUNT: process.env.STARTER_SEED_COUNT || '20',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
);
child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
