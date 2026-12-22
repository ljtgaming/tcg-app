import { expect, test } from '@playwright/test';

test('named templates and selection survive reload and deletion preserves the legacy default and history', async ({ page }) => {
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.route('https://asia-en.onepiece-cardgame.com/**', (route) => route.abort());
  await page.goto('/');
  await page.getByLabel('Import catalog CSV').setInputFiles('src/fixtures/catalog.csv');
  await expect(page.getByRole('heading', { name: 'Monkey.D.Luffy' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  const selection = editor.getByRole('combobox', { name: 'Template selection' });
  await editor.getByRole('searchbox').fill('OP16-015');
  await editor.getByRole('button', { name: /Select.*Monkey.D.Luffy.*p1/ }).click();
  await editor.getByLabel('Post title (optional)').fill('Template offer');
  await selection.selectOption({ label: 'Bundle (preset)' });
  await expect(editor.getByLabel('Template text')).toHaveValue(/Bundle offer/);
  await editor.getByLabel('Template name').fill('Weekend bundle');
  await editor.getByLabel('Template text').fill('{{title}}\n{{#cards}}{{name}} x{{quantity}}{{/cards}}\nBundle footer');
  await editor.getByRole('button', { name: 'Save named template' }).click();
  await expect(editor.getByText('Template “Weekend bundle” saved on this browser.')).toBeVisible();
  await editor.getByRole('button', { name: 'Generate post' }).click();
  await expect(editor.getByLabel('Post output')).toHaveValue(/Template offer\nMonkey.D.Luffy x1\nBundle footer/);
  await editor.getByRole('button', { name: 'Save post' }).click();
  await expect(editor.getByText(/Post saved to local history/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Selling posts' }).click();
  await expect(selection).toHaveValue(/selling-template/);
  await expect(editor.getByLabel('Template name')).toHaveValue('Weekend bundle');
  await expect(editor.getByText('Template offer')).toBeVisible();
  await editor.getByRole('button', { name: 'Delete template' }).click();
  await expect(selection).toHaveValue('default');
  await expect(editor.getByText('Template offer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'My Inventory (0)' })).toBeVisible();
});

test('template controls fit mobile and remain keyboard accessible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.route('**/catalog/one-piece.csv', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Selling posts' }).click();
  const editor = page.getByRole('region', { name: 'Selling posts' });
  const selection = editor.getByRole('combobox', { name: 'Template selection' });
  await expect(selection).toBeEnabled();
  await selection.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(editor.getByLabel('Template name')).toHaveValue('Single card');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
