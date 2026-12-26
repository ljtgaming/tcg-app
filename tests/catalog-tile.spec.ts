import { expect, test } from '@playwright/test';

const longName = 'A very long card name that wraps across several lines without hiding the ownership badge';
const csv = ['cardId,name,set,variant,image',
  'OP01-001,Light artwork,Romance Dawn,Standard,https://art.example.test/light.svg',
  'OP01-001,Light artwork,Romance Dawn,Foil,',
  `OP01-002,${longName},Romance Dawn,Foil,https://art.example.test/dark.svg`,
  'OP01-003,Missing artwork,Romance Dawn,Standard,',
  'OP01-004,Blocked artwork,Romance Dawn,Standard,https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP01-004.png',
].join('\n');
const artwork = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="180"><rect width="140" height="180" fill="${color}"/><rect x="10" y="10" width="120" height="160" fill="none" stroke="${color === 'white' ? '#17243a' : 'white'}" stroke-width="3"/><path d="M35 75h70M70 40v70" stroke="${color === 'white' ? '#17243a' : 'white'}" stroke-width="3"/></svg>`;

for (const viewport of [{ width: 320, height: 800, label: 'narrow-mobile' }, { width: 375, height: 850, label: 'mobile' }, { width: 1280, height: 900, label: 'desktop' }]) {
  test(`Catalog artwork add overlay preserves tile actions and artwork at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
    await page.route('https://art.example.test/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: artwork(route.request().url().includes('light') ? 'white' : '#101827') }));
    await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Official source' }));
    await page.goto('/');
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'art.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const grid = page.locator('.catalog-picker-results .card-picker-results');
    const light = grid.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Light artwork' }) });
    const dark = grid.getByRole('article').filter({ has: page.getByRole('heading', { name: longName }) });
    const missing = grid.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Missing artwork' }) });
    const blocked = grid.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Blocked artwork' }) });
    const plus = (tile: typeof light) => tile.getByRole('button', { name: / to inventory$/ });
    const details = page.getByRole('dialog', { name: 'Light artwork', exact: true });

    await expect(light.locator('.card-art img')).toBeVisible();
    await expect(dark.locator('.card-art img')).toBeVisible();
    await expect(missing.getByText('No artwork')).toHaveCount(1);
    await expect(missing.locator('.card-art-fallback svg')).toBeVisible();
    await expect(blocked.getByRole('link', { name: /Open official image/ })).toBeVisible();
    for (const tile of [light, dark, missing, blocked]) {
      const action = plus(tile);
      await expect(action).toBeVisible();
      await expect(action).toHaveAttribute('title', 'Add to inventory');
      await expect(action).toHaveText('');
      await expect(action.locator('svg')).toBeVisible();
      await expect(tile.locator('.card-actions').getByRole('button', { name: / to inventory$/ })).toHaveCount(0);
      const position = await tile.evaluate((element) => {
        const art = element.querySelector('.card-art')!.getBoundingClientRect();
        const button = element.querySelector('.catalog-add-icon')!.getBoundingClientRect();
        return { width: button.width, height: button.height, inset: art.right - button.right, bottom: art.bottom - button.bottom };
      });
      expect(position).toEqual({ width: 44, height: 44, inset: viewport.width <= 700 ? 4 : 8, bottom: viewport.width <= 700 ? 4 : 8 });
    }
    const heights = await grid.getByRole('article').evaluateAll((tiles) => tiles.map((tile) => ({ height: tile.getBoundingClientRect().height, y: tile.getBoundingClientRect().y })));
    if (viewport.width <= 700) {
      const byRow = new Map<number, number[]>();
      for (const tile of heights) byRow.set(tile.y, [...(byRow.get(tile.y) || []), tile.height]);
      for (const row of byRow.values()) expect(new Set(row).size).toBe(1);
    } else expect(new Set(heights.map((tile) => tile.height)).size, JSON.stringify(heights)).toBe(1);
    expect(heights[0].height).toBeGreaterThanOrEqual(viewport.width <= 700 ? 180 : 260);
    await expect(light.getByText('2 printings · View artwork')).toBeVisible();
    const nameStyle = await dark.getByRole('heading', { name: longName }).evaluate((heading) => ({ clamp: getComputedStyle(heading).webkitLineClamp, title: heading.getAttribute('title'), text: heading.textContent }));
    expect(nameStyle).toEqual({ clamp: '2', title: longName, text: longName });

    await light.locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    await expect(details).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(light.getByRole('button', { name: /View details/ })).toBeFocused();
    if (viewport.width <= 700) await light.locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    else await light.getByRole('button', { name: /View details/ }).click();
    await expect(details).toBeVisible();
    await page.keyboard.press('Escape');
    await plus(light).focus();
    await expect(plus(light)).toBeFocused();
    const focus = await plus(light).evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, width: getComputedStyle(element).outlineWidth, offset: getComputedStyle(element).outlineOffset }));
    expect(focus).toEqual({ style: 'solid', width: '2px', offset: '3px' });
    await plus(light).click();
    await expect(page.getByRole('dialog', { name: 'Add Light artwork' })).toBeVisible();
    await expect(details).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Select printing Standard/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Select printing Foil/ })).toBeVisible();
    await page.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(page.getByRole('alert')).toHaveText('Choose an exact printing before saving.');
    await page.getByRole('button', { name: /^Select printing Standard/ }).click();
    await expect(page.getByRole('radio', { name: 'Confirm this exact printing' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(plus(light)).toBeFocused();

    await plus(dark).click();
    await expect(page.getByRole('dialog', { name: `Add ${longName}` })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Confirm this exact printing' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Save to inventory' }).click();
    await expect(plus(dark)).toBeFocused();
    const toast = page.getByText('Saved to inventory on this browser.');
    await expect(toast).toBeVisible();
    await expect(toast.locator('..')).toHaveCSS('position', 'fixed');
    await expect(dark.getByText('1 owned')).toBeVisible();
    await expect(dark.getByRole('heading', { name: longName })).toBeVisible();
    if (viewport.width <= 700) await dark.locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    else await dark.getByRole('button', { name: /View details/ }).click();
    await expect(page.getByRole('dialog', { name: longName, exact: true }).getByRole('heading', { name: longName })).toBeVisible();
    await page.keyboard.press('Escape');

    const fallback = blocked.getByRole('link', { name: /Open official image/ });
    const fallbackGeometry = await blocked.evaluate((element) => {
      const link = element.querySelector('.card-art-source')!.getBoundingClientRect();
      const add = element.querySelector('.catalog-add-icon')!.getBoundingClientRect();
      const fallback = element.querySelector('.card-art-fallback')!.getBoundingClientRect();
      return { linkRight: link.right, addLeft: add.left, linkHeight: link.height, fallbackBottom: fallback.bottom, linkTop: link.top };
    });
    expect(fallbackGeometry.linkRight).toBeLessThanOrEqual(fallbackGeometry.addLeft);
    expect(fallbackGeometry.linkHeight).toBeGreaterThanOrEqual(44);
    expect(fallbackGeometry.fallbackBottom).toBeLessThanOrEqual(fallbackGeometry.linkTop);
    const popupPromise = page.waitForEvent('popup');
    await fallback.click();
    const popup = await popupPromise;
    await expect(popup).toHaveURL(/asia-en\.onepiece-cardgame\.com/);
    await popup.close();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(toast).toHaveCount(0, { timeout: 6000 });

    await grid.screenshot({ path: testInfo.outputPath(`catalog-tile-${viewport.label}.png`) });
    const edgeStyle = await page.addStyleTag({ content: '.card-art-area .catalog-add-icon { bottom: -8px; }' });
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
    await page.screenshot({ path: testInfo.outputPath(`catalog-tile-${viewport.label}-edge.png`), fullPage: true });
    await edgeStyle.evaluate((element) => element.parentNode?.removeChild(element));
  });
}
