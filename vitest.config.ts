import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: [
      'packages/**/*.test.ts',
      'packages/**/test/**/*.ts',
      'tests/engine/**/*.test.ts',
      'tests/storage/**/*.test.ts',
    ],
    environment: 'node',
    testTimeout: 15000,
  },
});
