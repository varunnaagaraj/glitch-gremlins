import { expect, test } from '@playwright/test';
import { challenges } from '../../packages/curriculum/src/index';
import type { Template } from '../../packages/curriculum/src/types';
import { runChallenge } from './runner-helper';

const count = Number(process.env.SEED_COUNT || 0);
const starterCount = Number(process.env.STARTER_SEED_COUNT || 0);
if (![count, starterCount].every((value) => Number.isInteger(value) && value >= 0))
  throw new Error('SEED_COUNT and STARTER_SEED_COUNT must be non-negative integers.');
test.describe('reference seed release gate', () => {
  test.skip(
    count === 0,
    'Set SEED_COUNT=1000 to run the PRD release gate. Normal e2e tests execute one fixed regression seed.',
  );
  for (const challenge of challenges) {
    for (const template of ['react', 'vanilla'] as Template[]) {
      test(`${challenge.title} · ${template} · ${count} seeds`, async ({ page }) => {
        test.setTimeout(Math.max(60000, count * 25000));
        let maxDurationMs = 0;
        let totalDurationMs = 0;
        for (let seed = 0; seed < count; seed++) {
          const result = await runChallenge(
            page,
            challenge.id,
            template,
            'solution',
            `release-${seed}`,
          );
          if (!result.passed)
            await test.info().attach('failed-replay.json', {
              body: JSON.stringify(result, null, 2),
              contentType: 'application/json',
            });
          expect(
            result.checks.filter((check) => !check.passed),
            `Seed release-${seed}: ${JSON.stringify(result.checks)}`,
          ).toEqual([]);
          maxDurationMs = Math.max(maxDurationMs, result.duration);
          totalDurationMs += result.duration;
          if ((seed + 1) % 100 === 0)
            console.log(`${challenge.title} (${template}): ${seed + 1}/${count} seeds passed`);
        }
        await test.info().attach('seed-gate-summary.json', {
          body: JSON.stringify({
            challengeId: challenge.id,
            template,
            seeds: count,
            passed: count,
            maxDurationMs,
            meanDurationMs: Math.round(totalDurationMs / count),
          }),
          contentType: 'application/json',
        });
      });
    }
  }
});

test.describe('known-bad seed release gate', () => {
  test.skip(
    starterCount === 0,
    'Set STARTER_SEED_COUNT=20 to verify that deliberately broken starters fail across schedules.',
  );
  for (const challenge of challenges) {
    for (const template of ['react', 'vanilla'] as Template[]) {
      test(`${challenge.title} · ${template} · ${starterCount} broken seeds`, async ({ page }) => {
        test.setTimeout(Math.max(60000, starterCount * 25000));
        let maxDurationMs = 0;
        let totalDurationMs = 0;
        for (let seed = 0; seed < starterCount; seed++) {
          const result = await runChallenge(
            page,
            challenge.id,
            template,
            'starter',
            `broken-${seed}`,
          );
          if (result.passed)
            await test.info().attach('unexpected-pass.json', {
              body: JSON.stringify(result, null, 2),
              contentType: 'application/json',
            });
          expect(result.passed, `Broken starter unexpectedly passed seed broken-${seed}.`).toBe(
            false,
          );
          const firstFailure = result.checks.find((check) => !check.passed);
          expect(firstFailure).toBeDefined();
          expect(
            result.events.some(
              (event) => event.id === firstFailure?.eventId && event.snapshot !== undefined,
            ),
          ).toBe(true);
          maxDurationMs = Math.max(maxDurationMs, result.duration);
          totalDurationMs += result.duration;
        }
        await test.info().attach('starter-gate-summary.json', {
          body: JSON.stringify({
            challengeId: challenge.id,
            template,
            seeds: starterCount,
            correctlyRejected: starterCount,
            maxDurationMs,
            meanDurationMs: Math.round(totalDurationMs / starterCount),
          }),
          contentType: 'application/json',
        });
      });
    }
  }
});
