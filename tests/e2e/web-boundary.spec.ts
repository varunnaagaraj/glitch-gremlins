import { expect, test } from '@playwright/test';

test('the parent blocks preview navigation outside the runner origin and permits inert replay', async ({
  page,
}) => {
  const destination = 'https://frame-navigation.invalid/harmless-test';
  let interceptedRequests = 0;

  // Fulfill locally if the boundary regresses. This test never contacts the
  // destination and does not depend on DNS or an external service.
  await page.route('https://frame-navigation.invalid/**', async (route) => {
    interceptedRequests++;
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><title>Intercepted destination</title><p>Navigation escaped the runner.</p>',
    });
  });

  const response = await page.goto('/challenges/echo', { waitUntil: 'networkidle' });
  expect(response?.headers()['content-security-policy']).toContain('frame-src ');
  const preview = page.locator('iframe[title="Echo learner preview"]');
  await expect(
    page
      .frameLocator('iframe[title="Echo learner preview"]')
      .getByRole('textbox', { name: 'Message', exact: true }),
  ).toBeVisible({ timeout: 30_000 });
  const previewElement = await preview.elementHandle();
  const frame = await previewElement?.contentFrame();
  expect(frame).not.toBeNull();
  if (!frame) throw new Error('The learner frame did not mount.');

  // A learner document can navigate itself even without allow-top-navigation.
  // The embedding page must retain the origin restriction across that change.
  await frame.evaluate((url) => {
    const button = document.createElement('button');
    button.textContent = 'Attempt outside navigation';
    button.addEventListener('click', () => {
      window.location.href = url;
    });
    document.body.append(button);
  }, destination);
  const blocked = page.waitForEvent('console', {
    predicate: (message) =>
      message.type() === 'error' &&
      message.text().includes('frame-src') &&
      message.text().includes('frame-navigation.invalid'),
  });
  await frame.getByRole('button', { name: 'Attempt outside navigation' }).click();
  await blocked;
  expect(interceptedRequests).toBe(0);
  await expect(page).toHaveURL(/\/challenges\/echo$/);

  await page.evaluate(() => {
    const snapshot = document.createElement('iframe');
    snapshot.title = 'Boundary test replay';
    snapshot.setAttribute('sandbox', '');
    snapshot.srcdoc =
      '<!doctype html><html lang="en"><title>Replay</title><p>Inert replay remains visible.</p></html>';
    document.body.append(snapshot);
  });
  await expect(
    page
      .frameLocator('iframe[title="Boundary test replay"]')
      .getByText('Inert replay remains visible.'),
  ).toBeVisible();
});
