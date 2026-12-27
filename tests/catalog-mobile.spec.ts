import { expect, test } from '@playwright/test';

const csv = ['cardId,name,set,variant,image', ...Array.from({ length: 60 }, (_, index) => {
  const id = `OP01-${String(index + 1).padStart(3, '0')}`;
  const name = index === 0 ? 'A very long card name that should remain accessible in details' : `Sample ${index + 1}`;
  const image = index % 3 === 0 ? '' : `https://art.example.test/${index % 2 ? 'light' : 'dark'}.svg`;
  return `${id},${name},Romance Dawn,${index % 2 ? 'Foil' : 'Standard'},${image}`;
})].join('\n');

const art = (dark: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="180"><rect width="140" height="180" fill="${dark ? '#101827' : 'white'}"/><rect x="10" y="10" width="120" height="160" fill="none" stroke="${dark ? 'white' : '#17243a'}" stroke-width="3"/></svg>`;

for (const width of [320, 360, 375, 430]) {
  test(`mobile Catalog grid and pagination measurements at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
    await page.route('https://art.example.test/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: art(route.request().url().includes('dark')) }));
    await page.goto('/');
    await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'mobile.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const importToggle = page.getByRole('button', { name: 'Import / refresh catalog' });
    if (await importToggle.getAttribute('aria-expanded') === 'true') await importToggle.click();
    await page.evaluate(() => scrollTo(0, 0));
    const grid = page.locator('.catalog-picker-results .card-picker-results');
    const cards = grid.getByRole('article');
    const more = page.getByRole('button', { name: /Show more cards/ });
    await expect(cards).toHaveCount(24);
    await expect(more).toHaveText('Show more cards (24 of 60)');
    const compactStyle = await page.addStyleTag({ content: '.catalog-mobile-tile .card-id, .catalog-mobile-tile .catalog-mobile-variant, .catalog-mobile-tile .catalog-variants-count { display: none !important; }' });
    await cards.first().screenshot({ path: testInfo.outputPath(`catalog-art-only-${width}.png`) });
    await compactStyle.evaluate((element) => element.parentNode?.removeChild(element));
    await cards.first().screenshot({ path: testInfo.outputPath(`catalog-art-id-${width}.png`) });
    const experiments: { count: number; distance: number }[] = [];
    for (const count of [18, 24, 48]) {
      await page.evaluate((size) => {
        const list = document.querySelector('.catalog-picker-results .card-picker-results');
        const item = list?.querySelector('li');
        if (!list || !item) return;
        const source = item.cloneNode(true);
        for (const child of [...list.children].slice(1)) child.remove();
        for (let index = 1; index < size; index++) list.appendChild(source.cloneNode(true));
      }, count);
      const distance = await grid.evaluate((element) => {
        const children = [...element.children];
        const last = children[children.length - 1];
        return last.getBoundingClientRect().bottom + scrollY;
      });
      experiments.push({ count, distance });
      await page.evaluate((size) => {
        const list = document.querySelector('.catalog-picker-results .card-picker-results');
        if (!list) return;
        const existing = [...list.children];
        for (const child of existing.slice(size)) child.remove();
      }, 24);
      if (count !== 24) await page.reload();
      if (count !== 24) {
        await expect(cards).toHaveCount(24);
        const toggle = page.getByRole('button', { name: 'Import / refresh catalog' });
        if (await toggle.getAttribute('aria-expanded') === 'true') await toggle.click();
      }
    }
    const geometry = await grid.evaluate((element) => {
      const tiles = [...element.querySelectorAll('article')];
      const grid = element.getBoundingClientRect();
      const button = tiles[0].querySelector('.catalog-add-icon')!.getBoundingClientRect();
      const first = tiles[0].getBoundingClientRect();
      const row = tiles.filter((tile) => Math.abs(tile.getBoundingClientRect().top - first.top) < 2);
      return { columns: getComputedStyle(element).gridTemplateColumns.split(' ').length, tileWidth: first.width, artworkHeight: tiles[0].querySelector('.card-art')!.getBoundingClientRect().height, target: [button.width, button.height], firstRow: row.length, gridTop: grid.top, visible: tiles.filter((tile) => { const rect = tile.getBoundingClientRect(); return rect.top < innerHeight && rect.bottom > 0; }).length };
    });
    expect(geometry.columns).toBe(width === 320 ? 2 : 3);
    expect(geometry.firstRow).toBe(geometry.columns);
    expect(geometry.target).toEqual([44, 44]);
    expect(geometry.tileWidth).toBeGreaterThanOrEqual(95);
    await expect(cards.first().getByRole('heading', { includeHidden: true })).toHaveCount(1);
    await expect(cards.first().getByRole('heading', { includeHidden: true })).toHaveText('A very long card name that should remain accessible in details');
    expect(await cards.first().getByRole('heading', { includeHidden: true }).evaluate((heading) => ({ width: heading.getBoundingClientRect().width, clip: getComputedStyle(heading).clipPath }))).toEqual({ width: 1, clip: 'inset(50%)' });
    await expect(cards.first().locator('.card-id')).toHaveText('OP01-001');
    await cards.first().locator('.card-art-open').click({ position: { x: 15, y: 15 } });
    await expect(page.getByRole('dialog', { name: 'A very long card name that should remain accessible in details' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cards.first().getByRole('button', { name: /View details/ })).toBeFocused();
    const baseline = await more.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    await more.scrollIntoViewIfNeeded();
    const before = await more.evaluate((element) => element.getBoundingClientRect().top);
    await more.click();
    await expect(cards).toHaveCount(48);
    await expect(more).toHaveText('Show more cards (48 of 60)');
    await expect(more).toBeFocused();
    const after = await more.evaluate((element) => element.getBoundingClientRect().top);
    expect(Math.abs(after - before)).toBeLessThan(3);
    const increment = await more.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    await more.click();
    await expect(cards).toHaveCount(60);
    await expect(more).toHaveCount(0);
    await page.getByRole('searchbox').fill('Sample 2');
    await expect(cards).toHaveCount(11);
    await page.getByRole('button', { name: 'Clear search by name or card id' }).click();
    await expect(cards).toHaveCount(24);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: testInfo.outputPath(`catalog-mobile-${width}.png`) });
    console.log(JSON.stringify({ width, ...geometry, showMoreDistance: baseline, secondShowMoreDistance: increment, increment: 24, experiments }));
  });
}
