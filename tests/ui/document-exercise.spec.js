import { readFile } from 'node:fs/promises';
import { test, expect, loadTask, confirmation, sendButton } from './fixtures.js';

test('local form exercise creates a readable and linked PDF and never sends without access', async ({ page }) => {
  await page.getByRole('button', { name: 'Bruk et eksempel' }).click();
  await page.getByRole('button', { name: 'Utfylling og PDF' }).click();
  await expect(page.getByRole('heading', { name: 'Utfylling og PDF-kopi' })).toBeVisible();
  await page.getByLabel('Vil du ha mer informasjon om testavtalen?').selectOption('yes');
  await page.getByRole('button', { name: 'Lag PDF og FHIR JSON' }).click();
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Last ned PDF', exact: true }).click()]);
  const [json] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Last ned DocumentReference' }).click()]);
  const bytes = await readFile(await pdf.path());
  const doc = JSON.parse(await readFile(await json.path(), 'utf8'));
  expect(bytes.toString('utf8')).toMatch(/Testsvar: Ja/);
  expect(doc.content[0].attachment.data).toBe(bytes.toString('base64'));
  expect(doc.subject.identifier.value).toBe('00000000000');
  await expect(page.getByRole('button', { name: 'Send PDF-kopi til Test02' })).toBeDisabled();
});


test('after the synthetic Task receipt, the browser sends one linked PDF to the same environment', async ({ page, app }) => {
  const task = await loadTask(page);
  await confirmation(page).check();
  await sendButton(page).click();
  await expect(page.getByRole('status')).toContainText('Oppgaven er mottatt');
  await page.getByRole('button', { name: 'Utfylling og PDF' }).click();
  await page.getByLabel('Vil du ha mer informasjon om testavtalen?').selectOption('no');
  await page.getByRole('button', { name: 'Lag PDF og FHIR JSON' }).click();
  await page.getByRole('checkbox', { name: 'Jeg bekrefter at både oppgaven og PDF-kopien bare har syntetiske testdata.' }).check();
  await page.getByRole('button', { name: 'Send PDF-kopi til Test02' }).click();
  await expect(page.getByText('PDF-kopien fikk positivt HTTP-svar.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send PDF-kopi til Test02' })).toBeDisabled();
  expect(app.documents).toHaveLength(1);
  expect(app.documents[0].environment).toBe('test02');
  expect(app.documents[0].document.context.related[0].identifier).toEqual(task.identifier[0]);
});
