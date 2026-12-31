import { expect, test } from '@playwright/test';
import { challenges } from '../../packages/curriculum/src/index';
import type { Template } from '../../packages/curriculum/src/types';
import { runChallenge } from './runner-helper';

test.describe('real learner execution in an opaque sandbox', () => {
  for (const challenge of challenges) {
    for (const template of ['react', 'vanilla'] as Template[]) {
      test(`${challenge.number}. ${challenge.title}: ${template} reference passes`, async ({
        page,
      }) => {
        const result = await runChallenge(page, challenge.id, template, 'solution');
        expect(
          result.checks.filter((check) => !check.passed),
          JSON.stringify(result.checks, null, 2),
        ).toEqual([]);
        expect(result.passed).toBe(true);
        expect(result.events.some((event) => event.snapshot)).toBe(true);
      });
      test(`${challenge.number}. ${challenge.title}: ${template} broken starter fails`, async ({
        page,
      }) => {
        const result = await runChallenge(page, challenge.id, template, 'starter');
        expect(
          result.passed,
          'A deliberately incomplete starter must not get a passing grade.',
        ).toBe(false);
        expect(result.checks.some((check) => !check.passed)).toBe(true);
        const firstFailure = result.checks.find((check) => !check.passed)!;
        expect(
          result.events.some(
            (event) => event.id === firstFailure.eventId && event.snapshot !== undefined,
          ),
        ).toBe(true);
      });
    }
  }
});
