import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('No catalog loaded')).toBeVisible();
});

test('editing and confirmed removal preserve the rest of the inventory', async ({ page }) => {
  await page.getByRole('button', { name: 'Manual entry' }).click();
  await page.getByLabel('Card name', { exact: true }).fill('Editable card');
  await page.getByRole('button', { name: 'Continue to quantity' }).click();
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await page.getByRole('button', { name: 'My Inventory (1)' }).click();
  await page.getByRole('button', { name: /Edit Editable card|Edit/ }).first().click();
  const edit = page.getByRole('dialog', { name: /Edit/ });
  await edit.getByLabel('Quantity').fill('3');
  await edit.getByLabel('Storage location').fill('Binder');
  await edit.getByRole('button', { name: /Save/ }).click();
  await expect(page.getByText('Qty: 3')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'My Inventory (3)' }).click();
  await expect(page.getByText('Location: Binder')).toBeVisible();
  await page.getByRole('button', { name: /Remove Editable card|Remove/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: /Cancel|Close/ }).click();
  await expect(page.getByText('Qty: 3')).toBeVisible();
  await page.getByRole('button', { name: /Remove Editable card|Remove/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Remove|Delete|Confirm/ }).click();
  await expect(page.getByText('No cards owned yet')).toBeVisible();
});

test('selling posts remain available without owned cards and history is explicit', async ({ page }) => {
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await expect(page.getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  await expect(editor).toBeVisible();
  await editor.getByRole('searchbox').fill('OP16-015');
  await editor.getByRole('button', { name: /Select.*Monkey.D.Luffy.*p1|Add.*Monkey.D.Luffy.*p1/ }).click();
  await editor.getByLabel('Post title (optional)').fill('Monkey offer');
  await editor.getByRole('button', { name: 'Generate post' }).click();
  const output = editor.getByRole('textbox', { name: 'Post output' });
  await expect(output).toHaveValue(/Monkey\.D\.Luffy/);
  await expect(output).not.toHaveValue(/Price:/);
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
  await editor.getByRole('button', { name: 'Save post' }).click();
  await expect(editor.getByText(/Post saved to local history/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Selling posts' }).click();
  await expect(page.getByText('Monkey offer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
});

test('inventory backup is visible and malformed imports preserve owned data', async ({ page }) => {
  await page.getByRole('button', { name: 'Manual entry' }).click();
  await page.getByLabel('Card name', { exact: true }).fill('Backup card');
  await page.getByRole('button', { name: 'Continue to quantity' }).click();
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await page.getByRole('button', { name: 'My Inventory (1)' }).click();
  await page.getByRole('button', { name: 'Inventory backup and restore' }).click();
  await expect(page.getByRole('button', { name: /Export.*inventory/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export.*inventory/ }).click();
  expect((await download).suggestedFilename()).toMatch(/inventory.*\.json$/);
  await expect(page.getByText(/Last export:/)).not.toHaveText('Last export: never');
  await page.getByLabel(/Import inventory/).setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('region', { name: 'Inventory backup and restore' }).getByRole('alert')).toHaveText(/Invalid JSON/);
  await expect(page.getByText('Backup card')).toBeVisible();
});

test('an exported inventory can be previewed and restored after removal', async ({ page }) => {
  await page.getByRole('button', { name: 'Manual entry' }).click();
  await page.getByLabel('Card name', { exact: true }).fill('Roundtrip card');
  await page.getByRole('button', { name: 'Continue to quantity' }).click();
  await page.getByLabel('Quantity').fill('4');
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await page.getByRole('button', { name: 'My Inventory (4)' }).click();
  await page.getByRole('button', { name: 'Inventory backup and restore' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export.*inventory/ }).click();
  const path = await (await download).path();
  if (!path) throw new Error('The downloaded backup was unavailable.');
  const backup = await readFile(path);
  await page.getByRole('button', { name: /Remove Roundtrip card/ }).click();
  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await expect(page.getByText('No cards owned yet')).toBeVisible();
  await page.getByLabel(/Import inventory/).setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: backup });
  await expect(page.getByRole('heading', { name: 'Import preview' })).toBeVisible();
  await expect(page.getByText('1 to add', { exact: false })).toBeVisible();
  await expect(page.getByText('No cards owned yet')).toBeVisible();
  await page.getByRole('button', { name: 'Apply import' }).click();
  await expect(page.getByRole('region', { name: 'Owned cards' }).getByText('Qty: 4')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'My Inventory (4)' }).click();
  await expect(page.getByText('Roundtrip card')).toBeVisible();
});

test('public catalog printing aliases survive an inventory download and restore', async ({ page }) => {
  await page.unroute('**/catalog/one-piece.csv');
  await page.reload();
  await page.getByRole('searchbox').fill('EB01-009');
  await page.getByRole('button', { name: 'Add Just Shut Up and Come with Us!!!! Variant p1 to inventory' }).click();
  await page.getByRole('radio', { name: 'Confirm this exact printing' }).check();
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await page.getByRole('button', { name: 'My Inventory (1)' }).click();
  await page.getByRole('button', { name: 'Inventory backup and restore' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export inventory' }).click();
  const path = await (await download).path();
  if (!path) throw new Error('The downloaded backup was unavailable.');
  const backup = await readFile(path);
  const data = JSON.parse(backup.toString());
  expect(data.version).toBe(1);
  expect(data.rows[0].printing.legacyIds).toEqual(expect.arrayContaining([expect.stringMatching(/^unknown:/)]));
  await page.getByRole('button', { name: /Remove Just Shut Up/ }).click();
  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await expect(page.getByText('No cards owned yet')).toBeVisible();
  await page.getByLabel('Import inventory').setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: backup });
  await expect(page.getByRole('heading', { name: 'Import preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Apply import' }).click();
  await expect(page.getByRole('region', { name: 'Owned cards' }).getByText('Qty: 1')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'My Inventory (1)' }).click();
  await page.getByRole('button', { name: 'Inventory backup and restore' }).click();
  const restoredDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export inventory' }).click();
  const restoredPath = await (await restoredDownload).path();
  if (!restoredPath) throw new Error('The restored backup was unavailable.');
  expect(JSON.parse((await readFile(restoredPath)).toString()).rows).toEqual(data.rows);
  await page.getByLabel('Import inventory').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...data, rows: [{ ...data.rows[0], printing: { ...data.rows[0].printing, legacyIds: [3] } }] })) });
  await expect(page.getByRole('region', { name: 'Inventory backup and restore' }).getByRole('alert')).toContainText('legacyIds');
  await expect(page.getByRole('region', { name: 'Owned cards' }).getByText('Qty: 1')).toBeVisible();
});

test('selling posts and backup controls fit a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.getByRole('button', { name: 'Selling posts' }).click();
  await expect(page.getByRole('heading', { name: /Selling posts/, level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'My Inventory (0)' }).click();
  await page.getByRole('button', { name: 'Inventory backup and restore' }).click();
  await expect(page.getByRole('button', { name: /Export.*inventory/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
