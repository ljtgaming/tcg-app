import { expect, test } from '@playwright/test';

for (const width of [375, 1100]) {
  test(`single-card selling scan groups variants and explicitly adds the chosen printing at ${width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 760 });
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
    await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
    await page.goto('/');
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'variants.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name,set,variant\nOP01-003,Monkey.D.Luffy,Romance Dawn,Foil\nOP01-003,Monkey.D.Luffy,Romance Dawn,Standard\nOP01-003,Monkey.D.Luffy,Paramount War,Standard') });
    const image = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 900; canvas.height = 450;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas unavailable');
      context.fillStyle = 'white'; context.fillRect(0, 0, 900, 450);
      context.fillStyle = 'black'; context.font = 'bold 80px monospace';
      context.fillText('OP01-003', 90, 170);
      context.fillText('MONKEY D LUFFY', 65, 290);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.getByRole('button', { name: 'Selling posts' }).click();
    const editor = page.getByRole('region', { name: 'Selling posts' });
    await editor.getByLabel('Post title (optional)').fill('Keep my draft');
    await editor.getByRole('button', { name: 'Scan cards' }).click();
    await editor.getByLabel('Upload an image').setInputFiles({ name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
    const base = editor.getByRole('button', { name: 'Select Monkey.D.Luffy (OP01-003)' });
    await expect(base).toBeVisible({ timeout: 45_000 });
    await expect(editor.getByText('Matched card ID · 3 catalog printings')).toBeVisible();
    await expect(editor.getByRole('button', { name: /Select Monkey.D.Luffy.*Foil/ })).toHaveCount(0);
    await expect(base).toHaveAttribute('aria-expanded', 'false');
    await base.click();
    const choice = editor.getByRole('region', { name: 'Choose printing for Monkey.D.Luffy' });
    await expect(base).toHaveAttribute('aria-expanded', 'true');
    await expect(base.locator('..')).toContainText('Choose printing for Monkey.D.Luffy');
    await expect(choice.getByRole('heading')).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Remove Monkey.D.Luffy' })).toHaveCount(0);
    await expect(choice.getByRole('button', { name: 'Add to post draft' })).toBeDisabled();
    await choice.getByRole('combobox', { name: 'Set' }).selectOption({ label: 'Romance Dawn' });
    await choice.getByRole('button', { name: /Select variant Foil/ }).click();
    await choice.getByRole('button', { name: 'Add to post draft' }).click();
    await expect(base).toBeFocused();
    await expect(base).toHaveAttribute('aria-expanded', 'false');
    await expect(choice).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Remove Monkey.D.Luffy' })).toBeVisible();
    await expect(editor.getByText('Variant: Foil')).toBeVisible();
    await expect(editor.getByLabel('Post title (optional)')).toHaveValue('Keep my draft');
    await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('selling picker and scanner actions fit narrow and desktop layouts', async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  for (const width of [320, 1100]) {
    await page.setViewportSize({ width, height: 760 });
    await editor.getByRole('searchbox').fill('OP16-015');
    const choice = editor.getByRole('button', { name: /Select.*Monkey.D.Luffy.*p1/ });
    await expect(choice).toBeVisible();
    await choice.click();
    await expect(editor.getByRole('button', { name: /Selected.*Monkey.D.Luffy.*p1/ })).toBeDisabled();
    const scan = editor.getByRole('button', { name: 'Scan cards' });
    await expect(scan.locator('.scan-disclosure-indicator')).toHaveText('+');
    await expect(scan.locator('svg')).toBeVisible();
    await scan.click();
    await expect(scan.locator('.scan-disclosure-indicator')).toHaveText('−');
    await expect(editor.getByRole('button', { name: 'One card' })).toHaveAttribute('aria-pressed', 'true');
    if (width === 320) await expect(editor.getByRole('button', { name: 'Take a photo' })).toBeVisible();
    else await expect(editor.getByRole('button', { name: 'Take a photo' })).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Upload an image' })).toBeVisible();
    await expect(editor.getByRole('button', { name: 'Enter manually' })).toHaveCount(0);
    await editor.getByRole('button', { name: 'Multiple cards' }).click();
    await expect(editor.getByRole('heading', { name: 'Review cards from a photo' })).toBeVisible();
    await expect(editor.getByRole('button', { name: 'Add card manually' })).toHaveCount(0);
    await scan.click();
    await expect(scan.locator('.scan-disclosure-indicator')).toHaveText('+');
    await expect(scan).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 320) await editor.getByRole('button', { name: /Remove Monkey.D.Luffy/ }).click();
  }
});

test('only the active tab mounts an upload input and switching preserves the selling draft', async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  await editor.getByRole('searchbox').fill('OP16-015');
  await editor.getByRole('button', { name: /Select.*Monkey.D.Luffy.*p1/ }).click();
  await editor.getByRole('button', { name: 'Scan cards' }).click();
  await expect(page.locator('input[aria-label="Upload an image"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Catalog', exact: true }).click();
  await expect(page.locator('input[aria-label="Upload an image"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await expect(page.locator('input[aria-label="Upload an image"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Selling posts' }).click();
  await expect(page.locator('input[aria-label="Upload an image"]')).toHaveCount(0);
  await expect(editor.getByRole('button', { name: 'Scan cards' })).toHaveAttribute('aria-expanded', 'false');
  await expect(editor.getByText('Monkey.D.Luffy (OP16-015)')).toBeVisible();
});

test('selling bulk review accepts a price before adding cards to the draft', async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'cards.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name\nOP01-003,Monkey.D.Luffy') });
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 586; canvas.height = 806;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#101827'; context.fillRect(0, 0, 586, 806);
    context.fillStyle = 'white'; context.fillRect(20, 20, 546, 766);
    context.fillStyle = 'black'; context.font = 'bold 28px monospace'; context.fillText('OP01-003', 395, 740);
    context.font = 'bold 36px monospace'; context.fillText('MONKEY D LUFFY', 60, 200);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  await editor.getByRole('button', { name: 'Scan cards' }).click();
  await editor.getByRole('button', { name: 'Multiple cards' }).click();
  await editor.getByLabel('Upload an image').setInputFiles({ name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  const row = editor.getByRole('listitem', { name: 'Card 1' });
  await expect(row).toBeVisible({ timeout: 45_000 });
  while (await editor.getByRole('listitem', { name: /^Card [2-9]\d*$/ }).count()) {
    await editor.getByRole('listitem', { name: /^Card [2-9]\d*$/ }).last().getByRole('button', { name: /^Remove card/ }).click();
  }
  if (!await row.getByRole('textbox', { name: 'Search catalog for card 1' }).isVisible()) await row.getByRole('button', { name: 'Correct or search catalog' }).click();
  await row.getByRole('textbox', { name: 'Search catalog for card 1' }).fill('OP01-003');
  await row.getByRole('button', { name: /Select Monkey.D.Luffy/ }).click();
  await row.getByRole('textbox', { name: 'Individual price for card 1 (optional)' }).fill('PHP 45');
  await expect(editor.getByRole('button', { name: 'Remove Monkey.D.Luffy' })).toHaveCount(0);
  await row.getByRole('radio', { name: 'Confirm this exact printing' }).check();
  await editor.getByRole('button', { name: 'Confirm reviewed cards' }).click();
  await expect(editor.getByText('Price: PHP 45')).toBeVisible();
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
});

test('selling search opens details separately and selected rows remain editable across dialogs and reset', async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  for (const width of [320, 1100]) {
    await page.setViewportSize({ width, height: 760 });
    await expect(editor.getByText(/Search by card name or ID/)).toBeVisible();
    await expect(editor.getByRole('button', { name: /Select.*Monkey.D.Luffy/ })).toHaveCount(0);
    const search = editor.getByRole('searchbox');
    await search.fill('OP16-015');
    const details = editor.getByRole('button', { name: /Card details for Monkey.D.Luffy.*p1/ });
    await details.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Monkey.D.Luffy' })).toBeVisible();
    await expect(editor.getByRole('button', { name: /Remove Monkey.D.Luffy/ })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(details).toBeFocused();
    await editor.getByRole('button', { name: /Select.*Monkey.D.Luffy.*p1/ }).click();
    const row = editor.getByRole('button', { name: /Remove Monkey.D.Luffy/ }).locator('..').locator('..').locator('..');
    await expect(row.getByText('Set: -THE TIME OF BATTLE- [OP-16]')).toBeVisible();
    await expect(row.getByRole('textbox', { name: 'Set' })).toHaveCount(0);
    await row.getByRole('button', { name: 'Edit Monkey.D.Luffy (OP16-015)' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Monkey.D.Luffy' });
    await edit.getByLabel('Quantity').fill('3');
    await edit.getByLabel('Individual price (optional)').fill('PHP 30');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(row.getByText('Quantity: 3')).toBeVisible();
    await expect(row.getByText('Price: PHP 30')).toBeVisible();
    await row.getByRole('button', { name: 'Edit Monkey.D.Luffy (OP16-015)' }).click();
    await expect(edit.getByLabel('Quantity')).toHaveValue('3');
    await edit.getByRole('button', { name: 'Close' }).click();
    await editor.getByRole('button', { name: 'Generate post' }).click();
    await expect(editor.getByLabel('Post output')).toHaveValue(/Quantity: 3/);
    await editor.getByRole('button', { name: 'New post' }).click();
    await expect(editor.getByLabel('Post output')).toHaveValue('');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
