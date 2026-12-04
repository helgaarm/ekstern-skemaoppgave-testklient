import { test, expect } from './fixtures.js';

test('seamless launch is a distinct operator check, not a simulated OIDC flow', async ({ page, app }) => {
  await page.getByRole('button', { name: 'Bruk et eksempel' }).click();
  await page.getByRole('button', { name: 'Sømløst uthopp', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sømløst uthopp', exact: true })).toBeVisible();
  await expect(page.getByText('Innbygger fyller ut skjemaet hos leverandøren, ikke på Helsenorge.')).toBeVisible();
  await expect(page.getByText('Startadresse i Task.instantiatesUri:')).toBeVisible();
  await expect(page.getByText('Denne testklienten kjører ikke OIDC eller callback.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send PDF-kopi til Test02' })).toHaveCount(0);
  expect(app.calls).toHaveLength(0);
});
