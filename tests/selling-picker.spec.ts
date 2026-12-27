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
    await expect(base.locator('..')).toContainText('Set');
    await expect(choice.getByRole('combobox', { name: 'Set' })).toBeFocused();
    await expect(choice.getByRole('heading')).toHaveCount(0);
    await expect(choice.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await expect(choice.getByRole('button', { name: 'Use unknown printing' })).toHaveCount(0);
    await expect(choice.getByRole('button', { name: 'Search manually' })).toHaveCount(0);
    await expect(choice.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('1');
    await expect(choice.getByRole('combobox', { name: 'Language' })).toHaveValue('JP');
    await expect(choice.getByRole('textbox', { name: 'Individual price (optional)' })).toHaveValue('');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Remove Monkey.D.Luffy' })).toHaveCount(0);
    await expect(choice.getByRole('button', { name: 'Add to draft' })).toBeDisabled();
    await choice.getByRole('combobox', { name: 'Set' }).selectOption({ label: 'Romance Dawn' });
    await choice.getByRole('button', { name: /Select artwork Foil/ }).click();
    await choice.getByRole('spinbutton', { name: 'Quantity' }).fill('2');
    await choice.getByRole('textbox', { name: 'Individual price (optional)' }).fill('PHP 80');
    await choice.getByRole('button', { name: 'Add to draft' }).click();
    await expect(base).toBeFocused();
    await expect(base).toHaveAttribute('aria-expanded', 'false');
    await expect(choice).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Remove Monkey.D.Luffy' })).toBeVisible();
    const selected = editor.getByRole('button', { name: 'Monkey.D.Luffy (OP01-003)', exact: true });
    await expect(selected.locator('..')).toHaveClass(/secondary camera-entry-match-toggle/);
    await expect(selected).toHaveAttribute('aria-expanded', 'true');
    const selectedRow = selected.locator('..').locator('..');
    await expect(selectedRow.getByRole('button', { name: /Select artwork Foil/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(selectedRow.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('2');
    await expect(selectedRow.getByRole('combobox', { name: 'Language' })).toHaveValue('JP');
    await expect(selectedRow.getByRole('textbox', { name: 'Individual price (optional)' })).toHaveValue('PHP 80');
    await selected.click();
    await expect(selected).toHaveAttribute('aria-expanded', 'false');
    await expect(selectedRow.getByRole('spinbutton', { name: 'Quantity' })).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Edit Monkey.D.Luffy (OP01-003)' })).toHaveCount(0);
    await expect(selected.locator('..').getByRole('button', { name: 'Remove Monkey.D.Luffy' })).toBeVisible();
    await selected.click();
    await expect(selectedRow.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('2');
    await expect(selectedRow.getByRole('combobox', { name: 'Language' })).toHaveValue('JP');
    await expect(selectedRow.getByRole('textbox', { name: 'Individual price (optional)' })).toHaveValue('PHP 80');
    await selectedRow.getByRole('spinbutton', { name: 'Quantity' }).fill('4');
    await expect(selectedRow.getByRole('button', { name: 'Save' })).toHaveCount(0);
    await expect(selected).toHaveAttribute('aria-expanded', 'true');
    await editor.getByRole('button', { name: 'Generate post' }).click();
    await expect(editor.getByLabel('Post output')).toHaveValue(/Quantity: 4/);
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
  await expect(editor.getByRole('button', { name: 'Monkey.D.Luffy (OP16-015)', exact: true })).toBeVisible();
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
  await expect(editor.getByRole('textbox', { name: 'Individual price (optional)' })).toHaveValue('PHP 45');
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
    await expect(row.getByRole('combobox', { name: 'Set' })).toHaveValue('set:op16');
    await expect(row.getByRole('button', { name: 'Edit Monkey.D.Luffy (OP16-015)' })).toHaveCount(0);
    await row.getByLabel('Quantity').fill('3');
    await row.getByLabel('Individual price (optional)').fill('PHP 30');
    await expect(row.getByLabel('Quantity')).toHaveValue('3');
    await expect(row.getByLabel('Individual price (optional)')).toHaveValue('PHP 30');
    await editor.getByRole('button', { name: 'Generate post' }).click();
    await expect(editor.getByLabel('Post output')).toHaveValue(/Quantity: 3/);
    await editor.getByRole('button', { name: 'New post' }).click();
    await expect(editor.getByLabel('Post output')).toHaveValue('');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

for (const width of [320, 375, 1100]) {
  test(`selected selling headings separate expansion and removal at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
    await page.goto('/');
    const longName = 'Monkey.D.Luffy - The Long Name of a Captain Who Sails Across the Grand Line and Beyond';
    const catalog = `cardId,name,set,variant\nOP01-001,Zoro,Romance Dawn,Foil\nOP01-002,${longName},Romance Dawn,Standard\n,Missing Identifier,Romance Dawn,Standard`;
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'heading.csv', mimeType: 'text/csv', buffer: Buffer.from(catalog) });
    await page.getByRole('searchbox', { name: 'Search by name or card ID' }).fill('OP01-001');
    await page.getByRole('button', { name: 'Add Zoro Foil to inventory' }).click();
    const inventoryEntry = page.getByRole('dialog');
    await expect(inventoryEntry.getByRole('radio', { name: 'Confirm this exact printing' })).toHaveCount(0);
    await inventoryEntry.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(page.getByRole('button', { name: 'My Inventory (1)' })).toBeVisible();

    await page.getByRole('button', { name: 'Selling posts' }).click();
    const editor = page.getByRole('region', { name: 'Selling posts' });
    for (const [query, name] of [['OP01-001', 'Zoro'], ['OP01-002', 'Monkey'], ['Missing Identifier', 'Missing Identifier']]) {
      await editor.getByRole('searchbox').fill(query);
      await editor.getByRole('button', { name: new RegExp(`^Select ${name}`) }).first().click();
    }
    await editor.getByRole('searchbox').clear();
    const rows = editor.locator('.selling-posts-selected > li');
    await expect(rows).toHaveCount(3);
    await expect(editor.getByRole('heading', { name: 'Selected cards' }).locator('..')).toHaveCSS('display', 'flex');
    await expect(editor.getByRole('heading', { name: 'Selected cards' }).locator('..')).toHaveCSS('margin-top', '16px');
    await expect(editor.getByRole('button', { name: 'Remove all' })).toBeVisible();

    for (const [index, accessibleName] of ['Zoro (OP01-001)', `${longName} (OP01-002)`, 'Missing Identifier (Card ID unknown)'].entries()) {
      const row = rows.nth(index);
      const toggle = row.getByRole('button', { name: accessibleName, exact: true });
      const remove = row.getByRole('button', { name: index === 1 ? `Remove ${longName}` : index === 2 ? 'Remove Missing Identifier' : 'Remove Zoro' });
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(toggle).toHaveCSS('display', 'grid');
      await expect(toggle).toHaveCSS('margin-top', '0px');
      await expect(remove).toHaveCSS('align-self', 'start');
      const geometry = await row.evaluate((item) => {
        const wrapper = item.querySelector('.selling-posts-selected-toggle')!;
        const toggle = wrapper.querySelector('button')!;
        const remove = wrapper.querySelector('.selling-posts-selected-remove')!;
        const name = toggle.querySelector('strong')!;
        const id = name.nextElementSibling!;
        const indicator = toggle.querySelector('.camera-entry-match-indicator')!;
        const bounds = (element: Element) => element.getBoundingClientRect();
        return {
          wrapper: bounds(wrapper).width, toggle: { width: bounds(toggle).width, height: bounds(toggle).height },
          remove: { width: bounds(remove).width, height: bounds(remove).height, right: bounds(wrapper).right - bounds(remove).right, top: bounds(remove).top - bounds(wrapper).top },
          name: { x: bounds(name).x, y: bounds(name).y }, id: { x: bounds(id).x, y: bounds(id).y },
          indicator: { x: bounds(indicator).x, y: bounds(indicator).y, height: bounds(indicator).height },
          scroll: item.scrollWidth, client: item.clientWidth,
        };
      });
      expect(geometry.toggle.width).toBeGreaterThanOrEqual(44);
      expect(geometry.toggle.height).toBeGreaterThanOrEqual(44);
      expect(geometry.remove.width).toBeGreaterThanOrEqual(72);
      expect(geometry.remove.height).toBeGreaterThanOrEqual(44);
      expect(geometry.remove.right).toBeLessThanOrEqual(6);
      expect(geometry.remove.top).toBeLessThanOrEqual(6);
      expect(geometry.id.x).toBe(geometry.name.x);
      expect(geometry.id.y).toBeGreaterThan(geometry.name.y);
      expect(geometry.indicator.x).toBeGreaterThan(geometry.name.x);
      expect(geometry.indicator.y).toBeGreaterThanOrEqual(geometry.name.y);
      expect(geometry.indicator.y).toBeLessThanOrEqual(geometry.id.y);
      expect(geometry.scroll).toBe(geometry.client);
      await toggle.focus();
      await expect(toggle).toBeFocused();
      await expect(toggle).toHaveCSS('outline-style', 'solid');
      await expect(toggle).toHaveCSS('outline-width', '2px');
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(row.locator('.selling-posts-card-content')).toBeHidden();
      await expect(remove).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(remove).toBeFocused();
      await expect(remove).toHaveCSS('outline-style', 'solid');
      await page.keyboard.press('Shift+Tab');
      await expect(toggle).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(row.getByRole('spinbutton', { name: 'Quantity' })).toBeVisible();
    }

    const shortToggle = rows.first().getByRole('button', { name: 'Zoro (OP01-001)' });
    await shortToggle.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(rows).toHaveCount(2);
    await expect(rows.first().getByRole('button', { name: `${longName} (OP01-002)` })).toBeFocused();
    await expect(editor.getByRole('button', { name: 'Remove all' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'My Inventory (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'My Inventory (1)' }).click();
    await expect(page.getByRole('button', { name: 'Edit Zoro inventory row' })).toBeVisible();
    await expect(page.getByText('Qty: 1')).toBeVisible();
  });
}
