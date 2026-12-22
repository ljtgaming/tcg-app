import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await expect(page.getByText('No catalog loaded')).toBeVisible();
});

test('desktop navigation keeps icons and labels with a non-color active indicator', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const name of ['Catalog', 'My Inventory (0)', 'Selling posts', 'Decks']) {
    const button = nav.getByRole('button', { name, exact: true });
    await expect(button.locator('svg')).toBeVisible();
    await expect(button.locator('.navigation-text')).toBeVisible();
    const size = await button.boundingBox();
    expect(size?.width).toBeGreaterThanOrEqual(44);
    expect(size?.height).toBeGreaterThanOrEqual(44);
  }
  const catalog = nav.getByRole('button', { name: 'Catalog' });
  expect(await catalog.evaluate((button) => getComputedStyle(button, '::after').width)).toBe('3px');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(catalog).toBeFocused();
  expect(await catalog.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('solid');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(nav.getByRole('button', { name: 'My Inventory (0)' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'My inventory.' })).toBeVisible();
});

test('narrow navigation keeps icons, accessible names and only the active label without overlap', async ({ page }) => {
  for (const width of [320, 375, 480]) {
    await page.setViewportSize({ width, height: 800 });
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    for (const name of ['Catalog', 'My Inventory (0)', 'Selling posts', 'Decks']) {
      const button = nav.getByRole('button', { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'page');
      for (const label of ['Catalog', 'My Inventory (0)', 'Selling posts', 'Decks']) {
        const destination = nav.getByRole('button', { name: label, exact: true });
        await expect(destination.locator('svg')).toBeVisible();
        if (label === name) await expect(destination.locator('.navigation-text')).toBeVisible();
        else await expect(destination.locator('.navigation-text')).toBeHidden();
        const size = await destination.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(44);
        expect(size?.height).toBeGreaterThanOrEqual(44);
      }
      expect(await button.evaluate((element) => getComputedStyle(element, '::after').height)).toBe('2px');
      const boxes = await nav.getByRole('button').evaluateAll((buttons) => buttons.map((element) => {
        const box = element.getBoundingClientRect();
        return { left: box.left, right: box.right };
      }));
      for (let index = 1; index < boxes.length; index++) expect(boxes[index].left).toBeGreaterThanOrEqual(boxes[index - 1].right);
      expect(boxes[0].left).toBeGreaterThanOrEqual(0);
      expect(boxes[boxes.length - 1].right).toBeLessThanOrEqual(width);
    }
  }
});
