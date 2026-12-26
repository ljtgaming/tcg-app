import { expect, test } from '@playwright/test';

const card = (id: string, setId: string, sourceVariantId: string, known = true) => ({ id, gameId: 'one-piece', cardId: 'OP01-001', name: 'Grouped card', setId, setLabel: setId === 'A' ? 'Romance Dawn' : 'Paramount War', sourceVariantId, known, origin: 'catalog' as const });
const standard = card('standard', 'A', 'base');
const foil = card('foil', 'A', 'p1');
const reprint = card('reprint', 'B', 'base');
const unknown = { ...standard, id: 'unknown:one', known: false };
const manual = { ...standard, id: 'manual:one', origin: 'manual' as const, name: 'Custom card' };
const rows = [
  { id: 'a', printing: standard, quantity: 2, location: 'Binder', language: 'English' },
  { id: 'b', printing: foil, quantity: 3, location: 'Box', language: 'Japanese' },
  { id: 'c', printing: standard, quantity: 4, location: 'Box', language: 'English' },
  { id: 'd', printing: reprint, quantity: 5, location: 'Shelf' },
  { id: 'e', printing: unknown, quantity: 6 },
  { id: 'f', printing: manual, quantity: 7 },
];

for (const viewport of [{ width: 375, label: 'mobile' }, { width: 1280, label: 'desktop' }]) {
  test(`owned variants compare collapsed, expanded and visible-row layouts at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: 850 });
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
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
    const toggle = group.getByRole('button', { name: 'Owned variants (4 rows)' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(group.getByText('Location: Binder')).not.toBeVisible();
    await group.screenshot({ path: testInfo.outputPath(`inventory-variants-${viewport.label}-collapsed.png`) });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(group.getByText('Romance Dawn', { exact: true })).toHaveCount(3);
    await expect(group.getByText('Paramount War', { exact: true })).toBeVisible();
    await expect(group.getByText('Qty: 2', { exact: true })).toBeVisible();
    await expect(group.getByText('Language: Japanese', { exact: true })).toBeVisible();
    await expect(results.getByRole('article')).toHaveCount(3);
    await expect(results.getByRole('heading', { name: 'Custom card' })).toBeVisible();
    await expect(group.getByRole('button', { name: /^Edit Grouped card inventory row/ })).toHaveCount(4);
    await expect(group.getByRole('button', { name: /^Remove Grouped card inventory row/ })).toHaveCount(4);
    const foilDetails = group.getByRole('button', { name: /View details for Grouped card \(Variant p1/ });
    await foilDetails.click();
    await expect(page.getByRole('dialog').getByText('Variant p1', { exact: true })).toBeVisible();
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
    const edit = group.getByRole('button', { name: /Edit Grouped card inventory row .*Binder/ });
    await edit.click();
    await expect(page.getByRole('dialog', { name: 'Edit Grouped card' })).toBeVisible();
    await page.getByRole('dialog').getByLabel('Quantity').fill('8');
    await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeFocused();
    await expect(group.getByText('Qty: 8', { exact: true })).toBeVisible();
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
    await expect(group.getByRole('button', { name: 'Owned variants (3 rows)' })).toBeVisible();
    await expect(group.getByText('Qty: 4', { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
