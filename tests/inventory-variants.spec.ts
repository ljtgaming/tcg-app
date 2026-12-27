import { expect, test } from '@playwright/test';

const card = (id: string, setId: string, sourceVariantId: string, known = true) => ({ id, gameId: 'one-piece', cardId: 'OP01-001', name: 'Grouped card', setId, setLabel: setId === 'A' ? 'Romance Dawn' : 'Paramount War', sourceVariantId, known, origin: 'catalog' as const });
const standard = card('standard', 'A', 'base');
const foil = { ...card('foil', 'A', 'p1'), imageReference: 'https://art.example.test/foil.svg' };
const reprint = { ...card('reprint', 'B', 'base'), imageReference: 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP01-001.png' };
const unknown = { ...standard, id: 'unknown:one', known: false };
const manual = { ...standard, id: 'manual:one', origin: 'manual' as const, name: 'Custom card' };
const rows = [
  { id: 'a', printing: { ...standard, imageReference: 'https://art.example.test/standard.svg' }, quantity: 2, location: 'Binder', language: 'English' },
  { id: 'b', printing: foil, quantity: 3, location: 'Box', language: 'Japanese' },
  { id: 'c', printing: { ...standard, imageReference: 'https://art.example.test/standard.svg' }, quantity: 4, location: 'Box', language: 'English' },
  { id: 'd', printing: reprint, quantity: 5, location: 'Shelf' },
  { id: 'e', printing: unknown, quantity: 6 },
  { id: 'f', printing: manual, quantity: 7 },
];

for (const viewport of [{ width: 320, label: 'narrow-mobile' }, { width: 375, label: 'mobile' }, { width: 1280, label: 'desktop' }]) {
  test(`owned variants compare collapsed, expanded and visible-row layouts at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: 850 });
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
    await page.route('https://art.example.test/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="180"><rect width="140" height="180" fill="#284d72"/><rect x="10" y="10" width="120" height="160" fill="none" stroke="white" stroke-width="3"/></svg>' }));
    await page.goto('/');
    await page.evaluate(async (items) => {
      const request = indexedDB.open('tcg-inventory', 2);
      const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('inventory', 'readwrite');
        for (const item of items) transaction.objectStore('inventory').put(item);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
      database.close();
    }, rows);
    await page.reload();
    await page.getByRole('button', { name: 'My Inventory (27)' }).click();
    const results = page.getByRole('region', { name: 'Owned cards' });
    await expect(results).toContainText('6 / 6 rows');
    await expect(results).toContainText('5 distinct printings');
    const group = results.getByRole('article').filter({ has: page.locator('.inventory-variants') });
    const toggle = group.getByRole('button', { name: 'Owned artwork (4 rows)' });
    await expect(group.locator(':scope > .card-art')).toHaveCount(0);
    const header = group.locator('.inventory-group-header');
    await expect(header.getByRole('heading', { name: 'Grouped card' })).toBeVisible();
    const headerDetails = header.getByRole('button', { name: 'View details for Grouped card (OP01-001, Standard)' });
    await expect(headerDetails).toBeVisible();
    const headerGeometry = await header.evaluate((element) => { const title = element.querySelector('h3')!.getBoundingClientRect(); const action = element.querySelector('button')!.getBoundingClientRect(); return { titleInside: title.top >= action.top && title.bottom <= action.bottom, width: action.width, height: action.height }; });
    expect(headerGeometry.titleInside).toBe(true);
    expect(headerGeometry.height).toBeGreaterThanOrEqual(44);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(group.getByText('Location: Binder')).not.toBeVisible();
    await group.screenshot({ path: testInfo.outputPath(`inventory-variants-${viewport.label}-collapsed.png`) });
    await headerDetails.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Grouped card' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(headerDetails).toBeFocused();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const artwork = group.locator('.inventory-variants li');
    await expect(artwork).toHaveCount(4);
    await expect(artwork.nth(0).locator('img')).toHaveAttribute('src', 'https://art.example.test/standard.svg');
    await expect(artwork.nth(1).locator('img')).toHaveAttribute('src', 'https://art.example.test/foil.svg');
    await expect(artwork.nth(2).locator('img')).toHaveAttribute('src', 'https://art.example.test/standard.svg');
    await expect(artwork.nth(3).getByRole('link', { name: /Open official image/ })).toHaveAttribute('href', 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP01-001.png');
    const artworkGeometry = await artwork.evaluateAll((items) => items.map((item) => { const art = item.querySelector('.card-art')!.getBoundingClientRect(); return { width: art.width, height: art.height, x: art.x, y: art.y }; }));
    for (const art of artworkGeometry) expect(art.height / art.width).toBeCloseTo(4 / 3, 1);
    expect(artworkGeometry[0].y).toBe(artworkGeometry[1].y);
    expect(artworkGeometry[0].x).toBeLessThan(artworkGeometry[1].x);
    const actionTargets = await artwork.nth(0).locator('.inventory-artwork-remove').evaluateAll((buttons) => buttons.map((button) => { const bounds = button.getBoundingClientRect(); return { width: bounds.width, height: bounds.height }; }));
    for (const target of actionTargets) { expect(target.width).toBeGreaterThanOrEqual(44); expect(target.height).toBeGreaterThanOrEqual(44); }
    const corners = await artwork.nth(0).evaluate((row) => { const art = row.querySelector('.card-art')!.getBoundingClientRect(); const badge = row.querySelector('.inventory-artwork-language')!.getBoundingClientRect(); const trash = row.querySelector('.inventory-artwork-remove')!.getBoundingClientRect(); return { left: badge.left - art.left, right: art.right - trash.right, top: trash.top - art.top, disjoint: badge.right <= trash.left }; });
    expect(corners.left).toBeGreaterThanOrEqual(0);
    expect(corners.right).toBeGreaterThanOrEqual(0);
    expect(corners.top).toBeGreaterThanOrEqual(0);
    expect(corners.disjoint).toBe(true);
    const quantityGeometry = await artwork.nth(0).locator('.inventory-quantity-controls').evaluate((element) => { const buttons = element.querySelectorAll('button'); const minus = buttons[0].getBoundingClientRect(); const value = element.querySelector('output')!.getBoundingClientRect(); const plus = buttons[1].getBoundingClientRect(); return { minus: minus.width, plus: plus.width, between: value.left >= minus.right && value.right <= plus.left, width: value.width }; });
    expect(quantityGeometry.minus).toBeGreaterThanOrEqual(44);
    expect(quantityGeometry.plus).toBeGreaterThanOrEqual(44);
    expect(quantityGeometry.between).toBe(true);
    expect(quantityGeometry.width).toBeGreaterThan(0);
    const rowsGeometry = await artwork.evaluateAll((items) => items.map((item) => { const art = item.querySelector('.inventory-artwork')!.getBoundingClientRect(); const controls = item.querySelector('.inventory-quantity')!.getBoundingClientRect(); const title = item.querySelector('.inventory-variant-name')!; return { top: item.getBoundingClientRect().top, bottom: item.getBoundingClientRect().bottom, artBottom: art.bottom, controlsTop: controls.top, controlsBottom: controls.bottom, titleWidth: title.getBoundingClientRect().width, titleClip: getComputedStyle(title).clipPath }; }));
    const firstRow = rowsGeometry.filter((row) => row.top === rowsGeometry[0].top);
    expect(firstRow.length).toBeGreaterThanOrEqual(2);
    if (viewport.width === 1280) expect(firstRow).toHaveLength(4);
    expect(new Set(firstRow.map((row) => row.bottom)).size).toBe(1);
    expect(Math.max(...firstRow.map((row) => row.artBottom)) - Math.min(...firstRow.map((row) => row.artBottom))).toBeLessThan(1);
    expect(Math.max(...firstRow.map((row) => row.controlsTop)) - Math.min(...firstRow.map((row) => row.controlsTop))).toBeLessThan(1);
    for (const row of rowsGeometry) { expect(row.controlsTop - row.artBottom).toBeGreaterThan(0); expect(row.controlsTop - row.artBottom).toBeLessThan(10); expect(row.titleWidth).toBe(1); expect(row.titleClip).toBe('inset(50%)'); }
    await expect(artwork.nth(0).getByText('EN', { exact: true })).toHaveAttribute('aria-label', 'Language: English (EN)');
    await expect(artwork.nth(1).getByText('JP', { exact: true })).toHaveAttribute('aria-label', 'Language: Japanese (JP)');
    await expect(artwork.nth(3).locator('.inventory-artwork-language')).toHaveCount(0);
    await expect(artwork.nth(0).getByRole('button', { name: /Remove Grouped card inventory row/ })).toHaveAttribute('title', 'Remove from inventory');
    await expect(artwork.nth(0).getByRole('button', { name: /Remove Grouped card inventory row/ }).locator('svg')).toBeVisible();
    await artwork.nth(1).locator('.card-art-open').click();
    await expect(page.getByRole('dialog', { name: 'Grouped card' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(artwork.nth(1).getByRole('button', { name: /View details/ })).toBeFocused();
    await expect(group.getByText('Romance Dawn', { exact: true })).toHaveCount(3);
    await expect(group.getByText('Paramount War', { exact: true })).toBeVisible();
    await expect(group.getByRole('status', { name: 'Quantity: 2' })).toBeVisible();
    await expect(group.getByText('JP', { exact: true })).toBeVisible();
    await expect(results.getByRole('article')).toHaveCount(3);
    await expect(results.getByRole('heading', { name: 'Custom card' })).toBeVisible();
    await expect(group.getByRole('button', { name: /^Edit Grouped card inventory row/ })).toHaveCount(0);
    await expect(group.getByText('Open artwork to view details or edit a row.')).toBeVisible();
    await expect(group.getByRole('button', { name: /^Remove Grouped card inventory row/ })).toHaveCount(4);
    const foilDetails = group.getByRole('button', { name: /View details for Grouped card \(Artwork p1/ });
    await foilDetails.focus();
    await expect(foilDetails).toHaveCSS('clip-path', 'none');
    await foilDetails.click();
    await expect(page.getByRole('dialog').getByText('Artwork p1', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(foilDetails).toBeFocused();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await group.screenshot({ path: testInfo.outputPath(`inventory-variants-${viewport.label}-expanded.png`) });
    const visibleStyle = await page.addStyleTag({ content: '.inventory-variants-toggle { visibility: hidden !important; height: 0 !important; min-height: 0 !important; padding: 0 !important; border: 0 !important; } .inventory-variants ul[hidden] { display: grid !important; }' });
    await group.screenshot({ path: testInfo.outputPath(`inventory-variants-${viewport.label}-visible.png`) });
    await visibleStyle.evaluate((element) => element.parentNode?.removeChild(element));
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(group.getByText('Location: Binder')).not.toBeVisible();
    await toggle.click();
    await artwork.nth(0).locator('.card-art-open').click();
    const details = page.getByRole('dialog', { name: 'Grouped card' });
    const edit = details.locator('[data-inventory-action="edit"][data-inventory-row="a"]');
    await edit.click();
    await expect(page.getByRole('dialog', { name: 'Edit Grouped card' })).toBeVisible();
    await page.getByRole('dialog').getByLabel('Quantity').fill('8');
    await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeFocused();
    await details.getByRole('button', { name: 'Close' }).click();
    await expect(artwork.nth(0).getByRole('button', { name: /View details/ })).toBeFocused();
    await expect(group.getByRole('status', { name: 'Quantity: 8' })).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search owned cards' }).fill('Grouped');
    await expect(results).toContainText('5 / 6 rows');
    if (viewport.width <= 700) await page.getByRole('button', { name: 'Show filters' }).click();
    await page.getByRole('combobox', { name: 'Set', exact: true }).selectOption('Paramount War');
    await expect(results).toContainText('1 / 6 rows');
    await expect(results.getByText('Qty: 5')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await page.getByRole('searchbox', { name: 'Search owned cards' }).clear();
    await expect(results).toContainText('6 / 6 rows');
    const remove = group.getByRole('button', { name: /Remove Grouped card inventory row .*Box, c/ });
    await remove.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm removal' }).click();
    await expect(results).toContainText('5 / 5 rows');
    await expect(group.getByRole('button', { name: 'Owned artwork (3 rows)' })).toBeVisible();
    await expect(group.getByRole('status', { name: 'Quantity: 4' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
