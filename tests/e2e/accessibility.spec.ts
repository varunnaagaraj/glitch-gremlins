import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');

type AccessibilityViolation = {
  id: string;
  impact: string | null;
  help: string;
  helpUrl: string;
  nodes: { target: string[]; failureSummary?: string; html: string }[];
};

async function audit(page: Page, testInfo: TestInfo, state: string) {
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run(
            context: Document,
            options: unknown,
          ): Promise<{ violations: AccessibilityViolation[] }>;
        };
      }
    ).axe;
    const result = await axe.run(document, {
      // Audit the platform UI. Learner source runs in an opaque-origin iframe.
      iframes: false,
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
    });
    return result.violations.map(({ id, impact, help, helpUrl, nodes }) => ({
      id,
      impact,
      help,
      helpUrl,
      nodes: nodes.map(({ target, failureSummary, html }) => ({ target, failureSummary, html })),
    }));
  });
  if (violations.length) {
    await testInfo.attach(`accessibility-${state}`, {
      body: JSON.stringify(violations, null, 2),
      contentType: 'application/json',
    });
  }
  expect(
    violations,
    `Automated WCAG findings in ${state}:\n${JSON.stringify(violations, null, 2)}`,
  ).toEqual([]);
  const size = await page.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(size.document, `Horizontal page overflow in ${state}`).toBeLessThanOrEqual(size.viewport);
}

for (const [device, viewport] of [
  ['desktop', { width: 1512, height: 1120 }],
  ['mobile', { width: 390, height: 844 }],
] as const) {
  test.describe(`Accessibility · ${device}`, () => {
    test.use({ viewport, reducedMotion: 'reduce' });

    for (const [name, path] of [
      ['map', '/'],
      ['guide', '/guide'],
      ['progress', '/progress'],
    ] as const) {
      test(`${name} has no automated WCAG A/AA findings`, async ({ page }, testInfo) => {
        await page.goto(path, { waitUntil: 'networkidle' });
        await expect(page.locator('main')).toBeVisible();
        await audit(page, testInfo, `${device}-${name}`);
      });
    }

    test('workbench stays accessible before and after a check', async ({ page }, testInfo) => {
      test.setTimeout(90_000);
      await page.goto('/challenges/echo', { waitUntil: 'networkidle' });
      await expect(
        page
          .frameLocator('iframe[title="Echo learner preview"]')
          .getByRole('textbox', { name: 'Message', exact: true }),
      ).toBeVisible({ timeout: 30_000 });
      const editor = page.locator('.code-editor .cm-content');
      await editor.focus();
      await page.keyboard.press('Tab');
      await expect(editor, 'Tab must move focus out of the code editor').not.toBeFocused();
      await audit(page, testInfo, `${device}-workbench-before-check`);
      await page.getByRole('button', { name: /Run checks/ }).click();
      await expect(
        page.getByRole('heading', { name: 'A loose thread. Let’s follow it.' }),
      ).toBeVisible({ timeout: 30_000 });
      await audit(page, testInfo, `${device}-workbench-after-check`);
      await page.goto('/progress', { waitUntil: 'networkidle' });
      await audit(page, testInfo, `${device}-progress-with-history`);
    });
  });
}
