import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
});

for (const viewport of [{ width: 375, height: 600 }, { width: 1280, height: 800 }]) {
  test(`inventory row editing and confirmed removal preserve browsing at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText('No catalog loaded')).toBeVisible();
    await page.getByRole('button', { name: 'My Inventory (0)' }).click();
    await page.getByRole('button', { name: 'Manual entry' }).click();
    await page.getByLabel('Card name', { exact: true }).fill('Editable card');
    await page.getByLabel('Quantity').fill('2');
    await page.getByLabel('Storage location').fill('Binder');
    await page.getByRole('button', { name: 'Save to inventory' }).click();
    await page.getByRole('button', { name: 'My Inventory (2)' }).click();
    const search = page.getByRole('searchbox', { name: 'Search owned cards' });
    await search.fill('Editable');
    const edit = page.getByRole('button', { name: 'Edit Editable card inventory row' });
    await expect(page.getByRole('article').getByText('Edit', { exact: true })).toBeVisible();
    await expect(page.getByRole('article').getByRole('button', { name: 'Remove Editable card inventory row' }).locator('svg')).toBeVisible();
    await edit.click();
    const dialog = page.getByRole('dialog', { name: 'Edit Editable card' });
    await expect(dialog.getByRole('heading', { name: 'Edit Editable card' })).toBeFocused();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport();
    await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeInViewport();
    await dialog.getByLabel('Quantity').fill('0');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Quantity must be a positive whole number.');
    await dialog.getByLabel('Quantity').fill('4');
    await dialog.getByLabel('Language').selectOption('JP');
    await expect(dialog.getByLabel('Condition')).toHaveCount(0);
    await dialog.getByRole('combobox', { name: 'Finish / treatment' }).selectOption('Foil');
    await dialog.getByLabel('Storage location').fill('Box');
    await dialog.getByLabel('Notes').fill('Keep safe');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(edit).toBeFocused();
    await expect(search).toHaveValue('Editable');
    await expect(page.getByText('Qty: 4')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'My Inventory (4)' }).click();
    await expect(page.getByText('JP', { exact: true })).toHaveAttribute('aria-label', 'Language: Japanese (JP)');
    await expect(page.getByText('Finish / treatment: Foil · Location: Box · Notes: Keep safe')).toBeVisible();
    const detail = page.getByRole('button', { name: 'View details for Editable card (card ID unknown, Unknown printing)' });
    await detail.click();
    const details = page.getByRole('dialog', { name: 'Editable card' });
    const detailEdit = details.getByRole('button', { name: /Edit inventory row/ });
    await expect(details.getByText('Edit', { exact: true })).toBeVisible();
    await expect(details.getByText('Remove', { exact: true })).toBeVisible();
    await detailEdit.click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(detailEdit).toBeFocused();
    await details.getByRole('button', { name: /Remove inventory row/ }).click();
    const confirmation = page.getByRole('dialog', { name: 'Remove Editable card?' });
    await expect(confirmation.getByText(/all 4 copies/)).toBeVisible();
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(details.getByRole('button', { name: /Remove inventory row/ })).toBeFocused();
    await details.getByRole('button', { name: /Remove inventory row/ }).click();
    await confirmation.getByRole('button', { name: 'Confirm removal' }).click();
    await expect(details.getByText('No copies of this printing are recorded.')).toBeVisible();
    await expect(details.getByRole('heading', { name: 'Editable card' })).toBeFocused();
    await details.getByRole('button', { name: 'Close' }).click();
    await expect(search).toBeFocused();
    await expect(page.getByText('No cards owned yet')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'My Inventory (0)' }).click();
    await expect(page.getByText('No cards owned yet')).toBeVisible();
  });

  test(`owned card details can add another language at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'language.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name,set,variant\nOP01-997,Language Sample,Romance Dawn,Standard') });
    const catalogAdd = page.getByRole('button', { name: 'Add Language Sample Standard to inventory' });
    await catalogAdd.click();
    await expect(page.getByRole('dialog').getByLabel('Language')).toHaveValue('');
    await page.getByRole('button', { name: 'Close' }).click();
    if (viewport.width <= 700) await page.getByRole('article').locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    else await page.getByRole('button', { name: 'View details for Language Sample (OP01-997, Standard)' }).click();
    await page.getByRole('dialog', { name: 'Language Sample' }).getByRole('button', { name: 'Add to inventory' }).click();
    await expect(page.getByRole('dialog').getByLabel('Language')).toHaveValue('');
    await page.getByRole('button', { name: 'Close' }).click();
    await catalogAdd.click();
    await page.getByRole('dialog').getByLabel('Language').selectOption('EN');
    await page.getByRole('button', { name: 'Save to inventory' }).click();
    await page.getByRole('button', { name: 'My Inventory (1)' }).click();
    const opener = page.getByRole('button', { name: 'View details for Language Sample (OP01-997, Standard)' });
    await opener.click();
    const details = page.getByRole('dialog', { name: 'Language Sample' });
    await details.getByRole('button', { name: 'Add to inventory' }).click();
    const entry = page.getByRole('dialog', { name: 'Add Language Sample' });
    await expect(entry.getByRole('combobox', { name: 'Language' })).toHaveValue('');
    await entry.getByRole('combobox', { name: 'Language' }).selectOption('JP');
    await entry.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(opener).toBeFocused();
    await expect(page.getByRole('button', { name: 'My Inventory (2)' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'My Inventory (2)' }).click();
    await page.getByRole('button', { name: 'Owned artwork (2 rows)' }).click();
    await expect(page.getByText('EN', { exact: true })).toHaveAttribute('aria-label', 'Language: English (EN)');
    await expect(page.getByText('JP', { exact: true })).toHaveAttribute('aria-label', 'Language: Japanese (JP)');
    await expect(page.getByRole('button', { name: /^Remove Language Sample inventory row/ })).toHaveCount(2);
  });

  test(`inventory artwork quantity controls persist at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'quantity.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name,set,variant\nOP01-997,Quantity Sample,Romance Dawn,Standard') });
    await page.getByRole('button', { name: 'Add Quantity Sample Standard to inventory' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save to inventory' }).click();
    await page.getByRole('button', { name: 'My Inventory (1)' }).click();
    const tile = page.getByRole('article');
    const decrease = tile.getByRole('button', { name: /Decrease quantity/ });
    const increase = tile.getByRole('button', { name: /Increase quantity/ });
    await expect(decrease).toBeDisabled();
    await expect(tile.getByRole('status', { name: 'Quantity: 1' })).toBeVisible();
    const targets = await tile.locator('.inventory-quantity button, .inventory-artwork-remove').evaluateAll((buttons) => buttons.map((button) => { const bounds = button.getBoundingClientRect(); return { width: bounds.width, height: bounds.height }; }));
    for (const target of targets) { expect(target.width).toBeGreaterThanOrEqual(44); expect(target.height).toBeGreaterThanOrEqual(44); }
    const trashVisual = await tile.locator('.inventory-artwork-remove').evaluate((button) => ({ left: getComputedStyle(button, '::before').left, right: getComputedStyle(button, '::before').right }));
    expect(trashVisual).toEqual({ left: '8px', right: '8px' });
    await increase.click();
    await expect(tile.getByRole('status', { name: 'Quantity: 2' })).toBeVisible();
    await expect(decrease).toBeEnabled();
    await increase.click();
    await expect(tile.getByRole('status', { name: 'Quantity: 3' })).toBeVisible();
    await decrease.click();
    await expect(tile.getByRole('status', { name: 'Quantity: 2' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'My Inventory (2)' }).click();
    await expect(tile.getByRole('status', { name: 'Quantity: 2' })).toBeVisible();
    await decrease.click();
    await expect(decrease).toBeDisabled();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await tile.getByRole('button', { name: 'Remove Quantity Sample inventory row' }).click();
    await expect(page.getByRole('dialog', { name: 'Remove Quantity Sample?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(tile.getByRole('status', { name: 'Quantity: 1' })).toBeVisible();
  });
}

test('catalog variants and manual inventory survive a real browser reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('No catalog loaded')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import / refresh catalog' })).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'My Inventory (0)' }).click();
  await page.getByRole('button', { name: 'Manual entry' }).click();
  await expect(page.getByRole('heading', { name: 'Manual entry' })).toBeFocused();
  await page.getByLabel('Card name', { exact: true }).fill('Handwritten card');
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await expect(page.getByRole('button', { name: 'My Inventory (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Catalog' }).click();
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await expect(page.getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveCount(1);
  await page.getByRole('searchbox').fill('OP16-015');
  await page.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }).click();
  await page.getByRole('button', { name: /Show artwork 2: r1/ }).click();
  await page.getByRole('button', { name: 'Add to inventory' }).click();
  await page.getByLabel('Quantity').fill('2');
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await expect(page.getByText('Saved to inventory on this browser.')).toBeVisible();
  await page.getByRole('button', { name: 'My Inventory (3)' }).click();
  await page.getByRole('button', { name: 'Manual entry' }).click();
  const manual = page.getByRole('dialog', { name: 'Manual entry' });
  await manual.getByLabel('Card name', { exact: true }).fill('Missing card');
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await expect(manual.getByRole('alert')).toHaveText('This card is not in the loaded catalog. Refresh or import the catalog to add it.');
  await manual.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'My Inventory (3)' })).toBeVisible();
  await page.getByRole('button', { name: 'Catalog' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'My Inventory (3)' })).toBeVisible();
  await page.getByRole('button', { name: 'My Inventory (3)' }).click();
  await expect(page.getByText('Qty: 2')).toBeVisible();
  await expect(page.getByText('Handwritten card')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Owned cards' }).getByText('Artwork r1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Catalog' }).click();
  await expect(page.getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Import / refresh catalog' })).toHaveAttribute('aria-expanded', 'false');
});

test('loads the bundled public catalog on mobile and does not refetch it on reload', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  let requests = 0;
  await page.route('**/catalog/one-piece.csv', (route) => { requests++; return route.continue(); });
  await page.goto('/');
  await expect(page.getByText(/Loaded \d+ printing\(s\) from the public catalog/)).toBeVisible();
  const tools = page.getByRole('button', { name: 'Import / refresh catalog' });
  const search = page.getByRole('searchbox');
  const filters = page.getByRole('button', { name: 'Show filters' });
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'Refresh public catalog' })).not.toBeVisible();
  await expect(search).toBeVisible();
  await expect(filters).toBeVisible();
  const searchBounds = await search.boundingBox();
  const filterBounds = await filters.boundingBox();
  const firstCard = page.getByRole('article').first();
  const cardBounds = await firstCard.boundingBox();
  expect(searchBounds?.y).toBeLessThan(filterBounds?.y ?? 0);
  expect(filterBounds?.y).toBeLessThan(cardBounds?.y ?? 0);
  expect(cardBounds?.y).toBeLessThan(760);
  await tools.click();
  await expect(page.getByRole('button', { name: 'Refresh public catalog' })).toBeVisible();
  await tools.click();
  await expect(page.getByRole('button', { name: /Show more cards/ })).toBeVisible();
  await search.fill('EB01-009');
  await expect(page.getByRole('heading', { name: 'Just Shut Up and Come with Us!!!!' }).first()).toBeVisible();
  expect(requests).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Just Shut Up and Come with Us!!!!' }).first()).toBeVisible();
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
  expect(requests).toBe(1);
});

test('the real public catalog expands printings and refresh preserves saved ownership', async ({ page }) => {
  let requests = 0;
  await page.route('**/catalog/one-piece.csv', (route) => { requests++; return route.continue(); });
  await page.goto('/');
  await expect(page.getByText('Loaded 5256 printing(s) from the public catalog.')).toBeVisible();
  const search = page.getByRole('searchbox');
  await search.fill('EB01-009');
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('-ONE PIECE CARD THE BEST vol.2- [PRB-02]');
  await expect(cards.nth(0)).toContainText('2 printings');
  await expect(cards.nth(1)).toContainText('-Memorial Collection- [EB-01]');
  await cards.nth(1).getByRole('button', { name: 'Add Just Shut Up and Come with Us!!!! Standard to inventory' }).click();
  await page.getByRole('button', { name: 'Save to inventory' }).click();
  await expect(page.getByRole('button', { name: 'My Inventory (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Import / refresh catalog' }).click();
  await page.getByRole('button', { name: 'Refresh public catalog' }).click();
  await expect(page.getByText('Loaded 5256 printing(s) from the public catalog. Existing inventory was not changed.')).toBeVisible();
  await expect(cards.nth(1).getByText('1 owned')).toBeVisible();
  expect(requests).toBe(2);
  await page.reload();
  await expect(page.getByRole('button', { name: 'My Inventory (1)' })).toBeVisible();
  expect(requests).toBe(2);
  await page.getByRole('searchbox').fill('EB01-009');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByRole('article').nth(1).getByText('1 owned')).toBeVisible();
});

test('blocked official artwork offers a direct link without requesting the image', async ({ page }) => {
  let imageRequests = 0;
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => { imageRequests++; return route.abort(); });
  await page.goto('/');
  await expect(page.getByText('No catalog loaded')).toBeVisible();
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await expect(page.getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveCount(1);
  const link = page.getByRole('link', { name: /Open official image for Monkey.D.Luffy.*Artwork p1/ });
  await expect(link).toHaveAttribute('href', 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP16-015_p1.png');
  await expect(link).toBeVisible();
  await link.evaluate((element) => element.addEventListener('click', (event) => event.preventDefault()));
  await link.click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(imageRequests).toBe(0);
});

for (const viewport of [{ width: 375, height: 760 }, { width: 1280, height: 800 }]) {
  test(`layout fits ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText('No catalog loaded')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Manual entry' })).toHaveCount(0);
    await page.getByRole('button', { name: 'My Inventory (0)' }).click();
    await expect(page.getByRole('button', { name: 'Manual entry' })).toBeVisible();
    await page.getByRole('button', { name: 'Catalog' }).click();
    if (viewport.width < 700) {
      const filters = page.getByRole('button', { name: 'Show filters' });
      await expect(filters).toBeVisible();
      await expect(page.getByLabel('Set')).not.toBeVisible();
      await filters.click();
      await expect(page.getByLabel('Set')).toBeVisible();
      await page.getByRole('button', { name: 'Hide filters' }).click();
      await expect(page.getByLabel('Set')).not.toBeVisible();
    } else {
      await expect(page.getByLabel('Set')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Show filters' })).not.toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
    await expect(page.getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const viewport of [{ width: 375, height: 760 }, { width: 1280, height: 800 }]) {
  test(`card details are usable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText('No catalog loaded')).toBeVisible();
    await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
    const search = page.getByRole('searchbox');
    await search.fill('OP16-015');
    const trigger = page.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' });
    await page.getByRole('article').first().locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    const dialog = page.getByRole('dialog', { name: 'Monkey.D.Luffy', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Monkey.D.Luffy' })).toBeFocused();
    const effect = dialog.getByRole('region', { name: 'Card text / Effect' });
    const triggerSection = dialog.getByRole('region', { name: 'Trigger' });
    await expect(effect.getByText("[On Your Opponent's Attack]", { exact: true })).toBeVisible();
    await expect(triggerSection.getByText('No Trigger')).toBeVisible();
    await expect(dialog.getByText('6000', { exact: true })).toBeVisible();
    if (viewport.width < 700) {
      const effectBounds = await effect.boundingBox();
      const triggerBounds = await triggerSection.boundingBox();
      const artworkBounds = await dialog.locator('.detail-art').boundingBox();
      expect(effectBounds?.y).toBeLessThan(triggerBounds?.y ?? 0);
      expect(triggerBounds?.y).toBeLessThan(artworkBounds?.y ?? 0);
    }
    await expect(dialog.getByText('No copies of this printing are recorded.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bounds = await dialog.boundingBox();
    expect(bounds?.width).toBeLessThanOrEqual(viewport.width);
    if (viewport.width < 700) {
      expect(bounds).toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    } else {
      expect(bounds?.width).toBe(800);
      expect(bounds?.x).toBe((viewport.width - 800) / 2);
      expect(bounds?.y).toBeGreaterThan(0);
      expect(Math.abs((bounds?.y ?? 0) + (bounds?.height ?? 0) / 2 - viewport.height / 2)).toBeLessThan(1);
    }
    await dialog.getByRole('button', { name: /Artwork r1/ }).click();
    await expect(dialog.getByText('Artwork r1', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(search).toHaveValue('OP16-015');
    await page.getByRole('article').first().locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Add to inventory' }).click();
    const entry = page.getByRole('dialog', { name: 'Add Monkey.D.Luffy' });
    await expect(dialog).not.toBeVisible();
    await expect(entry).toBeVisible();
    await expect(entry.getByRole('heading', { name: 'Add Monkey.D.Luffy' })).toBeFocused();
    await expect(entry.getByRole('button', { name: 'Close' })).toBeInViewport();
    await expect(entry.getByRole('button', { name: 'Save to inventory' })).toBeInViewport();
    const entryBounds = await entry.boundingBox();
    if (viewport.width < 700) {
      expect(entryBounds).toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    } else {
      expect(entryBounds?.width).toBe(640);
      expect(entryBounds?.x).toBe((viewport.width - 640) / 2);
      expect(entryBounds?.y).toBeGreaterThan(0);
    }
    await entry.getByRole('button', { name: /^Select artwork Artwork p1/ }).click();
    await page.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(entry).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.getByText('1 owned')).toBeVisible();
    await page.getByRole('button', { name: 'My Inventory (1)' }).click();
    await page.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }).click();
    await expect(dialog.getByText('Qty: 1')).toBeVisible();
    await expect(dialog.getByRole('region', { name: 'Card text / Effect' }).getByText("[On Your Opponent's Attack]", { exact: true })).toBeVisible();
  });
}

for (const viewport of [{ width: 375, height: 480 }, { width: 800, height: 480 }]) {
  test(`inventory entry keeps actions visible and preserves browsing at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText('No catalog loaded')).toBeVisible();
    await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
    const search = page.getByRole('searchbox');
    await search.fill('OP16-015');
    const add = page.getByRole('button', { name: 'Add Monkey.D.Luffy Artwork p1 to inventory' });
    await add.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => window.scrollY);
    await add.click();
    const entry = page.getByRole('dialog', { name: 'Add Monkey.D.Luffy' });
    const close = entry.getByRole('button', { name: 'Close' });
    const save = entry.getByRole('button', { name: 'Save to inventory' });
    await expect(entry.getByRole('heading', { name: 'Add Monkey.D.Luffy' })).toBeFocused();
    await expect(close).toBeInViewport();
    await expect(save).toBeInViewport();
    expect(await entry.locator('.entry-content').evaluate((element) => { element.scrollTop = element.scrollHeight; return element.scrollTop; })).toBeGreaterThan(0);
    await expect(close).toBeInViewport();
    await expect(save).toBeInViewport();
    await expect(entry).toHaveCSS('overflow', 'hidden');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(entry).not.toBeVisible();
    await expect(add).toBeFocused();
    await expect(search).toHaveValue('OP16-015');
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    await add.click();
    await entry.getByRole('button', { name: /^Select artwork Artwork p1/ }).click();
    await save.click();
    await expect(entry).not.toBeVisible();
    await expect(add).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    await page.getByRole('button', { name: 'My Inventory (1)' }).click();
    const manual = page.getByRole('button', { name: 'Manual entry' });
    await manual.click();
    const manualDialog = page.getByRole('dialog', { name: 'Manual entry' });
    const saveButton = manualDialog.getByRole('button', { name: 'Save to inventory' });
    await manualDialog.getByLabel('Card name', { exact: true }).fill('Monkey.D.Luffy');
    await manualDialog.getByRole('button', { name: 'Select Monkey.D.Luffy (OP16-015)' }).click();
    await manualDialog.getByRole('button', { name: /Select artwork p1/ }).click();
    expect(await manualDialog.locator('.entry-content').evaluate((element) => { element.scrollTop = element.scrollHeight; return element.scrollTop; })).toBeGreaterThan(0);
    await expect(manualDialog.getByRole('button', { name: 'Close' })).toBeInViewport();
    await expect(saveButton).toBeInViewport();
    await expect(manualDialog.getByLabel('Condition')).toHaveCount(0);
    await manualDialog.getByRole('button', { name: 'Close' }).click();
    await expect(manual).toBeFocused();
    await expect(page.getByRole('button', { name: 'My Inventory (1)' })).toBeVisible();
  });
}

test('multicolor details use one split circle with readable names on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto('/');
  await expect(page.getByText('No catalog loaded')).toBeVisible();
  const csv = 'cardId,name,color1,color2\nX,Multicolor,Red,Green\nY,Black card,Black,';
  await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'colors.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Multicolor', includeHidden: true }) }).locator('.card-art-open').click({ position: { x: 15, y: 15 } });
  const dialog = page.getByRole('dialog');
  const names = dialog.getByText('Red / Green');
  await expect(names).toBeVisible();
  const swatch = dialog.locator('.detail-color-swatch');
  await expect(swatch).toHaveCount(1);
  await expect(swatch).toHaveAttribute('aria-hidden', 'true');
  const halves = swatch.locator(':scope > span');
  await expect(halves).toHaveCount(2);
  await expect(halves.nth(0)).toHaveCSS('background-color', 'rgb(237, 98, 107)');
  await expect(halves.nth(1)).toHaveCSS('background-color', 'rgb(66, 199, 137)');
  const swatchBounds = await swatch.boundingBox();
  const left = await halves.nth(0).boundingBox();
  const right = await halves.nth(1).boundingBox();
  expect(swatchBounds?.width).toBe(14);
  expect(swatchBounds?.height).toBe(14);
  expect(left?.width).toBe(6);
  expect(right?.width).toBe(6);
  expect((left?.x ?? 0) + (left?.width ?? 0)).toBe(right?.x);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Black card', includeHidden: true }) }).locator('.card-art-open').click({ position: { x: 15, y: 15 } });
  await expect(dialog.getByText('Black', { exact: true })).toBeVisible();
  await expect(dialog.locator('.detail-color-swatch')).toHaveCSS('border-color', 'rgb(160, 174, 195)');
  await expect(dialog.locator('.detail-color-swatch > span')).toHaveCSS('background-color', 'rgb(17, 24, 39)');
});

for (const viewport of [{ width: 375, height: 480 }, { width: 800, height: 480 }]) {
  test(`card details keep Close visible while scrolling at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText('No catalog loaded')).toBeVisible();
    await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
    await page.getByRole('searchbox').fill('OP16-015');
    const trigger = page.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' });
    await page.getByRole('article').first().locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    const dialog = page.getByRole('dialog', { name: 'Monkey.D.Luffy' });
    const close = dialog.getByRole('button', { name: 'Close' });
    const bounds = await dialog.boundingBox();
    expect(bounds?.height).toBeLessThanOrEqual(viewport.height);
    expect(await dialog.evaluate((element) => { element.scrollTop = element.scrollHeight; return element.scrollTop; })).toBeGreaterThan(0);
    await expect(close).toBeInViewport();
    const closeBounds = await close.boundingBox();
    expect(closeBounds?.y).toBeGreaterThanOrEqual(bounds?.y ?? 0);
    expect((closeBounds?.y ?? 0) + (closeBounds?.height ?? 0)).toBeLessThanOrEqual((bounds?.y ?? 0) + (bounds?.height ?? 0));
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    if (viewport.width >= 700) {
      await trigger.click();
      await expect(dialog).toBeVisible();
      await page.mouse.click(5, 5);
      await expect(dialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
    }
  });
}
