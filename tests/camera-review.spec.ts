import { expect, test } from '@playwright/test';

test('on-device bulk OCR separates side-by-side and repeated synthetic cards', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 700;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#101827'; context.fillRect(0, 0, 1200, 700);
    const ids = ['OP01-001', 'OP01-003', 'OP01-001'];
    for (const [index, id] of ids.entries()) {
      const left = 20 + index * 400;
      context.fillStyle = 'white'; context.fillRect(left, 20, 360, 660);
      context.fillStyle = 'black'; context.font = 'bold 45px monospace'; context.fillText(id, left + 25, 610);
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('No canvas image'))));
    const file = new File([blob], 'cards.png', { type: 'image/png' });
    const path = '/src/camera-review.ts';
    const module = await import(path);
    const catalog = { updatedAt: '', sources: [], printings: [
      { id: 'zoro', cardId: 'OP01-001', name: 'Roronoa Zoro', gameId: 'one-piece', known: true, origin: 'catalog' },
      { id: 'luffy', cardId: 'OP01-003', name: 'Monkey.D.Luffy', gameId: 'one-piece', known: true, origin: 'catalog' },
    ] };
    const review = await module.reviewCameraImage(file, catalog);
    return { regions: review.regions.length, items: review.items.map((item: { matches: { printing: { id: string } }[]; quantity: number }) => [item.matches[0]?.printing.id, item.quantity]) };
  });
  expect(result.regions).toBe(3);
  expect(result.items).toEqual([['zoro', 2], ['luffy', 1]]);
});

test('bulk review is responsive and does not change inventory before explicit confirmation', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles({ name: 'cards.csv', mimeType: 'text/csv', buffer: Buffer.from('cardId,name\nOP01-001,Roronoa Zoro\nOP01-003,Monkey.D.Luffy') });
  await page.getByRole('button', { name: 'Scan cards' }).click();
  await page.getByRole('button', { name: 'Multiple cards' }).click();
  const review = page.getByRole('region', { name: 'Review cards from a photo' });
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 650;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#101827'; context.fillRect(0, 0, 800, 650);
    for (const [index, id] of ['OP01-001', 'OP01-003'].entries()) {
      const left = index * 400 + 20;
      context.fillStyle = 'white'; context.fillRect(left, 20, 360, 610);
      context.fillStyle = 'black'; context.font = 'bold 44px monospace'; context.fillText(id, left + 25, 570);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await review.getByLabel('Upload an image').setInputFiles({ name: 'cards.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  await expect(review.getByText('Roronoa Zoro', { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(review.getByText('Monkey.D.Luffy', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await review.getByRole('button', { name: 'Confirm reviewed cards' }).click();
  await expect(review.getByRole('alert')).toHaveText(/Confirm the exact printing/);
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
  await review.getByRole('radio', { name: 'Confirm this exact printing' }).nth(0).check();
  await review.getByRole('radio', { name: 'Confirm this exact printing' }).nth(1).check();
  await review.getByRole('button', { name: 'Confirm reviewed cards' }).click();
  await expect(page.getByRole('button', { name: 'My Inventory (2)' })).toBeVisible();
});
