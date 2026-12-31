import { test, expect } from '@playwright/test';

test('the chapter map filters all eight chapters and stays usable on mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Glitch Gremlins/);
  await expect(page.locator('.chapter-card')).toHaveCount(8);
  await page.getByRole('button', { name: 'Getting started', exact: true }).click();
  await expect(page.locator('.chapter-card')).toHaveCount(3);
  await page.getByRole('button', { name: 'State & sync', exact: true }).click();
  await expect(page.locator('.chapter-card')).toHaveCount(4);
  await page.getByRole('button', { name: /All chapters/ }).click();
  await page.getByRole('searchbox', { name: 'Search chapters' }).fill('offline');
  await expect(page.locator('.chapter-card')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search chapters' }).fill('a nonexistent gremlin');
  await expect(page.getByText('No gremlins by that name.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all chapters' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.locator('.sidebar')).toHaveClass(/sidebar-open/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Field guide', exact: true }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(
    page.getByRole('heading', { name: 'Meet the bugs. Keep the lesson.' }),
  ).toBeVisible();
});

test('browser compiler, actual checks, solution backup, and saved progress work together', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/challenges/echo');
  await expect(
    page
      .frameLocator('iframe[title="Echo learner preview"]')
      .getByRole('textbox', { name: 'Message', exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: /Run checks/ }).click();
  await expect(page.getByRole('heading', { name: 'A loose thread. Let’s follow it.' })).toBeVisible(
    { timeout: 30000 },
  );
  await expect(page.getByRole('button', { name: 'First failure' })).toBeVisible();
  await page.getByRole('button', { name: 'View reference solution' }).click();
  await page.getByRole('button', { name: 'Reveal solution', exact: true }).click();
  await page.getByRole('button', { name: 'Load reference solution' }).click();
  await page.getByRole('button', { name: /Run checks/ }).click();
  await expect(page.getByRole('heading', { name: 'Calm in the middle of the chaos.' })).toBeVisible(
    { timeout: 30000 },
  );
  await expect(page.getByRole('heading', { name: 'What you just made possible.' })).toBeVisible();
  await expect(page.getByText('Passed · assisted', { exact: true })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('glitch-gremlins:v1')!));
  expect(saved.chapters.echo.passed).toBe(true);
  expect(saved.chapters.echo.assisted).toBe(true);
  expect(saved.chapters.echo.attempts).toBe(2);
  expect(saved.backups['echo:react']).toBeTruthy();
  expect(saved.projects['echo:react']).not.toEqual(saved.backups['echo:react']);
  await page.reload();
  await expect(page.getByText('Passed · assisted', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restore my code' }).click();
  const restored = await page.evaluate(
    () => JSON.parse(localStorage.getItem('glitch-gremlins:v1')!).projects['echo:react'],
  );
  expect(restored).toEqual(saved.backups['echo:react']);
  expect(errors.filter((error) => !error.includes('favicon'))).toEqual([]);
});

test('tasks, hints, new files, vanilla workspace, and backup export are usable', async ({
  page,
}) => {
  await page.goto('/challenges/last-word');
  await page.getByRole('tab', { name: /Tasks/ }).click();
  await page.getByRole('checkbox').first().click();
  await expect(page.getByRole('checkbox').first()).toBeChecked();
  await page.getByRole('button', { name: /A little nudge/ }).click();
  await expect(page.locator('.hint')).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Starter template' }).selectOption('vanilla');
  await page.getByRole('button', { name: 'Add a file', exact: true }).click();
  await page.getByLabel('File path').fill('src/helpers.ts');
  await page.getByRole('button', { name: 'Add file', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'helpers.ts' })).toBeVisible();
  await page.goto('/progress');
  await expect(page.getByText('1/5 tasks', { exact: false })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup', exact: true }).click();
  expect((await download).suggestedFilename()).toBe('glitch-gremlins-backup.json');
});

test('all supporting pages and all chapter routes render without horizontal overflow', async ({
  page,
}) => {
  for (const path of [
    '/guide',
    '/about',
    '/progress',
    '/challenges/gossip-tabs',
    '/challenges/tunnel-mode',
    '/challenges/the-firehose',
    '/challenges/all-together-now',
  ]) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      path,
    ).toBe(true);
  }
});
