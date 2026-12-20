import { beforeEach, describe, expect, it } from 'vitest';
import { parseCatalog } from './catalog';
import type { Catalog, InventoryRow } from './model';
import { readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import {
  createSellingPostRecord, defaultSellingPostTemplate, deleteSellingPost, emptySellingPost,
  generateSellingPost, readSellingPostData, saveSellingPost, saveSellingPostTemplate,
  searchSellingPostCatalog, selectSellingPostCard, sellingPostCard,
} from './selling-posts';

const catalog = parseCatalog('cardId,name,set,variant\nOP01-001,Zoro,Romance Dawn,Foil\nOP01-001,Zoro,Romance Dawn,Standard\nOP02-001,Unknown,Unknown Set,', 'cards.csv');

beforeEach(async () => {
  const data = await readSellingPostData();
  for (const post of data.history) await deleteSellingPost(post.id);
  await saveSellingPostTemplate(defaultSellingPostTemplate);
});

describe('selling posts', () => {
  it('finds distinct catalog printings and does not mutate catalog or inventory', async () => {
    const inventory: InventoryRow[] = [{ id: 'inventory', printing: catalog.printings[0], quantity: 2 }];
    await saveCatalog(catalog);
    await saveInventory(inventory);
    const beforeCatalog = JSON.stringify(catalog);
    const beforeInventory = JSON.stringify(inventory);
    const found = searchSellingPostCatalog(catalog, 'OP01-001');
    expect(found).toHaveLength(2);
    const selected = selectSellingPostCard(selectSellingPostCard(emptySellingPost(), found[0]), found[1]);
    expect(selectSellingPostCard(selected, found[0])).toBe(selected);
    selected.cards[0].quantity = 12;
    selected.cards[0].price = 'PHP 300';
    const text = generateSellingPost(selected);
    expect(text).toContain('Quantity: 12');
    expect(text).toContain('Price: PHP 300');
    expect(text).toContain('Variant: Foil');
    expect(text).toContain('Variant: Standard');
    expect(text).not.toContain('Price: \n');
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
    expect(JSON.stringify(catalog)).toBe(beforeCatalog);
    expect(JSON.stringify(inventory)).toBe(beforeInventory);
  });

  it('omits empty optional fields and labels while preserving missing catalog data as unknown', () => {
    const printing = { id: 'unknown', gameId: 'one-piece', name: 'Mystery', origin: 'catalog' as const, known: false };
    const draft = selectSellingPostCard(emptySellingPost(), printing);
    expect(generateSellingPost(draft)).toBe('Mystery (Card ID unknown)\nSet: Set unknown | Variant: Variant unknown\nQuantity: 1');
    expect(generateSellingPost({ ...draft, title: 'Offer', payment: 'Cash', shipping: 'Meetup', notes: 'Bulk offer' })).toContain('Payment: Cash\nShipping: Meetup\nNotes: Bulk offer');
    expect(generateSellingPost({ ...draft, payment: 'Cash' }, '{{title}}\nPayment: {{payment}} | Shipping: {{shipping}}\nNotes: {{notes}}\n{{cards}}')).not.toMatch(/Shipping:|Notes:|Price:/);
  });

  it('validates quantity and template errors without changing history', async () => {
    const draft = selectSellingPostCard(emptySellingPost(), catalog.printings[0]);
    expect(() => generateSellingPost(draft, '{{#cards}}broken')).toThrow('close each');
    expect(() => generateSellingPost(draft, '{{invalid}}')).toThrow('Unknown template field');
    expect(() => generateSellingPost({ ...draft, cards: [{ ...draft.cards[0], quantity: 0 }] })).toThrow('positive whole number');
    expect(() => generateSellingPost({ ...draft, cards: [{ ...draft.cards[0], quantity: 1.5 }] })).toThrow('positive whole number');
    expect(() => generateSellingPost(emptySellingPost())).toThrow('Select at least one card');
    expect((await readSellingPostData()).history).toEqual([]);
  });

  it('persists only explicitly saved templates and history, including editable drafts', async () => {
    const draft = selectSellingPostCard({ ...emptySellingPost(), title: 'Offer' }, catalog.printings[0]);
    const custom = '{{title}}\n{{#cards}}{{name}}: {{quantity}}{{/cards}}';
    const text = generateSellingPost(draft, custom);
    expect(text).toBe('Offer\nZoro: 1');
    expect((await readSellingPostData()).history).toEqual([]);
    expect((await readSellingPostData()).template).toBe(defaultSellingPostTemplate);
    await saveSellingPostTemplate(custom);
    expect((await readSellingPostData()).template).toBe(custom);
    const post = createSellingPostRecord(draft, text, custom);
    expect((await readSellingPostData()).history).toEqual([]);
    await saveSellingPost(post);
    expect((await readSellingPostData()).history).toEqual([post]);
    draft.cards[0].name = 'Changed';
    expect((await readSellingPostData()).history[0].draft.cards[0].name).toBe('Zoro');
    await deleteSellingPost(post.id);
    expect((await readSellingPostData()).history).toEqual([]);
  });

  it('accepts unowned catalog cards and does not require an inventory dependency', () => {
    const standalone: Catalog = { printings: [catalog.printings[0]], sources: [], updatedAt: '' };
    expect(sellingPostCard(searchSellingPostCatalog(standalone, 'Zoro')[0])).toMatchObject({ printingId: standalone.printings[0].id, quantity: 1, price: '' });
  });
});
