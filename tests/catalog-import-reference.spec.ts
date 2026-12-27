import { expect, test } from '@playwright/test';

test('Catalog provides a downloadable importable reference without adding it automatically', async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Manual entry', exact: true })).toHaveCount(0);
  const tools = page.getByRole('region', { name: 'Catalog tools' });
  const link = tools.getByRole('link', { name: 'Download import reference CSV' });
  await expect(link).toHaveAttribute('download', 'import-reference.csv');
  await expect(link).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await link.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('import-reference.csv');
  const path = await download.path();
  expect(path).toBeTruthy();
  const response = await page.request.get(await link.getAttribute('href') || '');
  expect(response.ok()).toBe(true);
  const reference = await response.text();
  expect(reference).toContain('EXAMPLE-001');
  expect(reference).toContain('sourceVariantId');
  await expect(page.getByRole('heading', { name: 'No catalog loaded' })).toBeVisible();
  await tools.getByLabel('Import catalog CSV').setInputFiles({ name: 'import-reference.csv', mimeType: 'text/csv', buffer: Buffer.from(reference) });
  await expect(page.getByRole('heading', { name: 'Example card' })).toBeVisible();
  await expect(page.getByText('2 printings · View artwork')).toBeVisible();
  await page.getByRole('button', { name: 'My Inventory (0)' }).click();
  await expect(page.getByRole('button', { name: 'Manual entry', exact: true })).toBeVisible();
});
