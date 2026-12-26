import { expect, test } from '@playwright/test';

test('MVP 2 workspaces remain reachable on narrow mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await expect(page.getByText('No catalog loaded')).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation.getByRole('button', { name: 'Catalog', exact: true }).locator('svg')).toBeVisible();
  await expect(navigation.getByRole('button', { name: 'Selling posts', exact: true }).locator('svg')).toBeVisible();
  await expect(navigation.getByRole('button', { name: 'Catalog', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Decks' }).click();
  await expect(page.getByRole('heading', { name: 'Decks.' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Decks', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Catalog', exact: true }).click();
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await expect(page.getByRole('heading', { name: 'Camera-assisted entry' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Take a photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await expect(page.getByRole('heading', { name: 'Camera-assisted entry' })).not.toBeVisible();
  await page.getByText('Scraper extension (desktop)').click();
  await expect(page.getByLabel('Chrome extension ID')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('catalog groups variants but gallery selects the exact printing', async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  const card = page.getByRole('article').filter({ hasText: 'Monkey.D.Luffy' });
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Variant p1)' }).click();
  const dialog = page.getByRole('dialog');
  const gallery = dialog.getByRole('region', { name: 'Printing artwork' });
  await expect(gallery.getByRole('button', { name: /Show artwork 1: p1/ })).toHaveAttribute('aria-pressed', 'true');
  await gallery.getByRole('button', { name: /Show artwork 2: r1/ }).click();
  await expect(dialog.getByText('Variant r1', { exact: true })).toBeVisible();
  await expect(gallery.getByRole('button', { name: /Show artwork 2: r1/ })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Add to inventory' }).click();
  await expect(page.getByRole('radio', { name: 'Confirm this exact printing' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await page.getByRole('button', { name: 'My Inventory (1)' }).click();
  await expect(page.getByRole('region', { name: 'Owned cards' }).getByText('Variant r1', { exact: true })).toBeVisible();
});

test('card detail consolidates variants and cross-set reprints in one set-aware gallery', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Loaded 5256 printing(s) from the public catalog.')).toBeVisible();
  await page.getByRole('searchbox').fill('EB01-009');
  await page.getByRole('button', { name: /View details for Just Shut Up.*Variant p1/ }).click();
  const dialog = page.getByRole('dialog');
  const gallery = dialog.getByRole('region', { name: 'Printing artwork' });
  await expect(dialog.getByRole('heading', { name: 'Other printings' })).toHaveCount(0);
  await expect(gallery.getByRole('heading', { name: 'Set: -ONE PIECE CARD THE BEST vol.2- [PRB-02]' })).toBeVisible();
  await expect(gallery.getByRole('heading', { name: 'Set: -Memorial Collection- [EB-01]' })).toBeVisible();
  const order = await gallery.getByRole('heading', { level: 4 }).allTextContents();
  await expect(gallery.getByText('Selected', { exact: true })).toHaveCount(1);
  await gallery.getByRole('button', { name: /Memorial Collection.*Standard/ }).click();
  await expect(dialog.getByText('-Memorial Collection- [EB-01]', { exact: true })).toBeVisible();
  await expect(gallery.getByRole('button', { name: /Memorial Collection.*Standard/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(gallery.getByRole('button', { name: /Memorial Collection.*Standard/ }).getByText('Selected', { exact: true })).toBeVisible();
  expect(await gallery.getByRole('heading', { level: 4 }).allTextContents()).toEqual(order);
});

test('OCR worker, engine and English/Japanese data are served by the app', async ({ request }) => {
  for (const name of ['worker.min.js', 'tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm', 'eng.traineddata.gz', 'jpn.traineddata.gz']) {
    const response = await request.get(`/ocr/${name}`);
    expect(response.ok()).toBe(true);
    expect((await response.body()).length).toBeGreaterThan(1000);
  }
});

test('on-device OCR recognizes a generated card ID without external requests', async ({ page }) => {
  test.setTimeout(60_000);
  const external: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.hostname !== '127.0.0.1') external.push(request.url());
  });
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 900; canvas.height = 450;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = 'white'; context.fillRect(0, 0, 900, 450);
    context.fillStyle = 'black'; context.font = 'bold 80px monospace';
    context.fillText('OP01-001', 90, 170);
    context.fillText('RORONOA ZORO', 65, 290);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await page.getByLabel('Upload an image', { exact: true }).setInputFiles({ name: 'generated-card.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  await expect(page.getByRole('button', { name: /Select Roronoa Zoro/ })).toBeVisible({ timeout: 45_000 });
  await page.getByRole('button', { name: /Select Roronoa Zoro/ }).click();
  const manual = page.getByRole('dialog', { name: 'Manual entry' });
  await expect(manual).toBeVisible();
  await expect(manual.getByLabel('Card name')).toHaveValue('Roronoa Zoro');
  await expect(manual.getByLabel('Card ID (if known)')).toHaveValue('OP01-001');
  await expect(manual.getByRole('button', { name: 'Continue to quantity' })).toHaveCount(0);
  await expect(manual.getByRole('button', { name: 'Save to inventory' })).toBeVisible();
  await expect(manual.getByLabel('Quantity')).toHaveValue('1');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
  expect(external).toEqual([]);
});

test('on-device OCR reads a small bottom-right card ID', async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'target.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name\nOP18-051,Mr.4 & Miss.MerryChristmas') });
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 586; canvas.height = 806;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#738ca1'; context.fillRect(0, 0, 586, 806);
    context.fillStyle = '#dce7f4'; context.fillRect(405, 731, 145, 38);
    context.fillStyle = '#111827'; context.font = 'bold 22px monospace'; context.fillText('OP18-051', 425, 752);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await page.getByLabel('Upload an image', { exact: true }).setInputFiles({ name: 'bottom-id.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  await expect(page.getByRole('button', { name: /Select Mr\.4 & Miss\.MerryChristmas/ })).toBeVisible({ timeout: 45_000 });
});

test('on-device Japanese OCR matches a supplied Japanese catalog name', async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'japanese.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name,japaneseName\nJP01-001,Japanese card,ミス・メリークリスマス') });
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1100; canvas.height = 450;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = 'white'; context.fillRect(0, 0, 1100, 450);
    context.fillStyle = 'black'; context.font = '72px "MS Gothic", "Yu Gothic", sans-serif';
    context.fillText('ミス・メリークリスマス', 80, 240);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await page.getByLabel('Upload an image', { exact: true }).setInputFiles({ name: 'japanese.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  await expect(page.getByRole('button', { name: /Select Japanese card/ })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText('Matched Japanese card name')).toBeVisible();
});
