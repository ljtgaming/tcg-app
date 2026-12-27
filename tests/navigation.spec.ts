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

test('narrow navigation keeps only icons, accessible names and an active indicator without overlap', async ({ page }) => {
  for (const width of [320, 360, 361, 375, 480, 481, 700]) {
    await page.setViewportSize({ width, height: 800 });
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    const brand = page.locator('.sidebar .brand');
    const mark = brand.locator('.brand-mark');
    await expect(mark).toBeVisible();
    const brandBox = await brand.boundingBox();
    const markBox = await mark.boundingBox();
    expect(brandBox?.x).toBe(16);
    expect(markBox?.width).toBe(34);
    expect(markBox?.height).toBe(34);
    if (width <= 480) await expect(brand.locator('div')).toBeHidden();
    else await expect(brand.locator('div')).toBeVisible();
    const navBox = await nav.boundingBox();
    expect(navBox?.x).toBe(width - 216);
    expect(navBox?.width).toBe(200);
    expect(navBox?.x).toBeGreaterThanOrEqual((brandBox?.x ?? 0) + (brandBox?.width ?? 0) + 12);
    for (const name of ['Catalog', 'My Inventory (0)', 'Selling posts', 'Decks']) {
      const button = nav.getByRole('button', { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'page');
      for (const label of ['Catalog', 'My Inventory (0)', 'Selling posts', 'Decks']) {
        const destination = nav.getByRole('button', { name: label, exact: true });
        await expect(destination.locator('svg')).toBeVisible();
        await expect(destination.locator('.navigation-text')).toBeHidden();
        await expect(destination).toHaveAttribute('title', label);
        const size = await destination.boundingBox();
        expect(size?.width).toBe(44);
        expect(size?.height).toBe(44);
      }
      expect(await button.evaluate((element) => getComputedStyle(element, '::after').height)).toBe('2px');
      const boxes = await nav.getByRole('button').evaluateAll((buttons) => buttons.map((element) => {
        const box = element.getBoundingClientRect();
        return { left: box.left, right: box.right };
      }));
      for (let index = 1; index < boxes.length; index++) expect(boxes[index].left - boxes[index - 1].right).toBe(8);
      expect(boxes[boxes.length - 1].right).toBe(width - 16);
    }
    await nav.getByRole('button', { name: 'Decks' }).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    const decks = nav.getByRole('button', { name: 'Decks' });
    await expect(decks).toBeFocused();
    await expect(decks).toHaveCSS('outline-style', 'solid');
    await expect(decks).toHaveCSS('outline-width', '2px');
  }
  await page.setViewportSize({ width: 701, height: 800 });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav).toHaveCSS('display', 'grid');
  await expect(nav.getByRole('button', { name: 'Decks' }).locator('.navigation-text')).toBeVisible();
  await expect(page.locator('.sidebar .brand > div')).toBeVisible();
  expect(await nav.getByRole('button', { name: 'Decks' }).evaluate((button) => getComputedStyle(button, '::after').width)).toBe('3px');
});

test('mobile navigation stays sticky while scrolling and remains usable', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 650 });
  await page.evaluate(() => { const spacer = document.createElement('div'); spacer.style.height = '1500px'; document.querySelector('main')?.append(spacer); });
  const sidebar = page.locator('.sidebar');
  await expect(sidebar).toHaveCSS('position', 'sticky');
  await expect(sidebar).toHaveCSS('top', '0px');
  await page.evaluate(() => window.scrollTo(0, 750));
  expect((await sidebar.boundingBox())?.y).toBe(0);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'My Inventory (0)' }).click();
  await expect(page.getByRole('heading', { name: 'My inventory.' })).toBeVisible();
  expect((await sidebar.boundingBox())?.y).toBe(0);
});
