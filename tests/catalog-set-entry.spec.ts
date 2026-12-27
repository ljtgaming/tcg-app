import { expect, test } from '@playwright/test';

const csv = ['cardId,name,setId,set,variant,image',
  'OP01-997,Set Sample,A,Romance Dawn,Standard,https://art.example.test/standard.svg',
  'OP01-997,Set Sample,A,Romance Dawn,Foil,https://art.example.test/foil.svg',
  'OP01-997,Set Sample,B,Paramount War,Manga,https://art.example.test/manga.svg',
].join('\n');

for (const viewport of [{ width: 375, label: 'mobile' }, { width: 1280, label: 'desktop' }]) {
  test(`Catalog Add exposes sets and their artwork at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: 850 });
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
    await page.route('https://art.example.test/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="180"><rect width="140" height="180" fill="#284d72"/></svg>' }));
    await page.goto('/');
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'sets.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const add = page.getByRole('button', { name: 'Add Set Sample Standard to inventory' });
    await add.click();
    const entry = page.getByRole('dialog', { name: 'Add Set Sample' });
    const set = entry.getByRole('combobox', { name: 'Set' });
    await expect(set).toHaveValue('set:a');
    await expect(set.getByRole('option', { name: 'Paramount War' })).toHaveCount(1);
    await expect(entry.getByRole('button', { name: /^Select artwork Standard/ })).toBeVisible();
    await expect(entry.getByRole('button', { name: /^Select artwork Foil/ })).toBeVisible();
    await entry.screenshot({ path: testInfo.outputPath(`catalog-set-entry-${viewport.label}.png`) });
    await set.selectOption('set:b');
    await expect(entry.getByRole('button', { name: /^Select artwork Foil/ })).toHaveCount(0);
    await expect(entry.getByText(/Paramount War · Manga/)).toBeVisible();
    await set.selectOption('set:a');
    await entry.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(entry.getByRole('alert')).toHaveText('Choose an exact printing before saving.');
    await set.selectOption('set:b');
    await entry.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(add).toBeFocused();
    await page.reload();
    await page.getByRole('button', { name: 'My Inventory (1)' }).click();
    const inventory = page.getByRole('region', { name: 'Owned cards' });
    await expect(inventory.getByText('OP01-997 · Paramount War')).toBeVisible();
    await expect(inventory.getByText('Manga', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
