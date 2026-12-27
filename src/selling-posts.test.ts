import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCatalog } from './catalog';
import type { Catalog, InventoryRow } from './model';
import { readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import {
  createSellingPostRecord, defaultSellingPostTemplate, defaultSellingPostTemplateId, deleteNamedSellingPostTemplate,
  deleteSellingPost, emptySellingPost, generateSellingPost, readSellingPostData, saveNamedSellingPostTemplate,
  saveSellingPost, saveSellingPostTemplate, searchSellingPostCatalog, selectSellingPostCard,
  selectSellingPostTemplate, sellingPostCard, sellingPostTemplatePresets,
} from './selling-posts';

const catalog = parseCatalog('cardId,name,set,variant\nOP01-001,Zoro,Romance Dawn,Foil\nOP01-001,Zoro,Romance Dawn,Standard\nOP02-001,Unknown,Unknown Set,', 'cards.csv');

beforeEach(async () => {
  const data = await readSellingPostData();
  for (const post of data.history) await deleteSellingPost(post.id);
  for (const template of data.templates) await deleteNamedSellingPostTemplate(template.id);
  await saveSellingPostTemplate(defaultSellingPostTemplate);
  await selectSellingPostTemplate(defaultSellingPostTemplateId);
});

function deleteSellingDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase('tcg-selling-posts');
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function createLegacySellingDatabase(template: string, history: ReturnType<typeof createSellingPostRecord>): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tcg-selling-posts', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('settings').put(template, 'default-template');
      db.createObjectStore('history', { keyPath: 'id' }).put(history);
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  });
}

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
    expect(text).toContain('Artwork: Foil');
    expect(text).toContain('Artwork: Standard');
    expect(text).not.toContain('Price: \n');
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
    expect(JSON.stringify(catalog)).toBe(beforeCatalog);
    expect(JSON.stringify(inventory)).toBe(beforeInventory);
  });

  it('omits empty optional fields and labels while preserving missing catalog data as unknown', () => {
    const printing = { id: 'unknown', gameId: 'one-piece', name: 'Mystery', origin: 'catalog' as const, known: false };
    const draft = selectSellingPostCard(emptySellingPost(), printing);
    expect(generateSellingPost(draft)).toBe('Mystery (Card ID unknown)\nSet: Set unknown | Artwork: Artwork unknown\nQuantity: 1');
    expect(generateSellingPost({ ...draft, title: 'Offer', payment: 'Cash', shipping: 'Meetup', notes: 'Bulk offer' })).toContain('Payment: Cash\nShipping: Meetup\nNotes: Bulk offer');
    expect(generateSellingPost({ ...draft, payment: 'Cash' }, '{{title}}\nPayment: {{payment}} | Shipping: {{shipping}}\nNotes: {{notes}}\n{{cards}}')).not.toMatch(/Shipping:|Notes:|Price:/);
  });

  it('accepts artwork as a template alias without rewriting legacy variant tokens', () => {
    const draft = selectSellingPostCard(emptySellingPost(), catalog.printings[0]);
    expect(generateSellingPost(draft, '{{#cards}}{{artwork}}{{/cards}}')).toBe('Foil');
    expect(generateSellingPost(draft, '{{#cards}}Variant: {{variant}}{{/cards}}')).toBe('Variant: Foil');
    expect(defaultSellingPostTemplate).toContain('Artwork: {{artwork}}');
  });

  it('renders optional card language, preserves older history and saves scanned language', async () => {
    const draft = selectSellingPostCard(emptySellingPost(), catalog.printings[0]);
    expect(generateSellingPost(draft)).not.toContain('Language:');
    const withLanguage = { ...draft, cards: [{ ...draft.cards[0], language: 'JP', quantity: 4 }] };
    expect(generateSellingPost(withLanguage)).toContain('Quantity: 4\nLanguage: Japanese');
    expect(generateSellingPost(withLanguage, '{{cards}}')).toContain('Language: Japanese');
    expect(generateSellingPost({ ...draft, cards: [{ ...draft.cards[0], language: 'EN' }] }, '{{#cards}}{{language}}{{/cards}}')).toBe('English');
    const saved = createSellingPostRecord(withLanguage, 'Saved', defaultSellingPostTemplate);
    await saveSellingPost(saved);
    expect((await readSellingPostData()).history).toEqual([saved]);
    const legacy = { ...draft, cards: [{ ...draft.cards[0], language: undefined }] };
    expect(generateSellingPost(legacy)).not.toContain('Language:');
  });

  it('omits empty optional fields and conjunctions without changing populated fields or existing separators', () => {
    const draft = selectSellingPostCard(emptySellingPost(), catalog.printings[0]);
    const template = 'Payment: {{payment}} and Shipping: {{shipping}} and Notes: {{notes}}';
    expect(generateSellingPost({ ...draft, payment: 'Cash' }, template)).toBe('Payment: Cash');
    expect(generateSellingPost({ ...draft, shipping: 'Meetup' }, template)).toBe('Shipping: Meetup');
    expect(generateSellingPost({ ...draft, notes: 'Bulk offer' }, template)).toBe('Notes: Bulk offer');
    expect(generateSellingPost({ ...draft, payment: 'Cash', notes: 'Bulk offer' }, template)).toBe('Payment: Cash and Notes: Bulk offer');
    expect(generateSellingPost({ ...draft, payment: 'Cash', shipping: 'Meetup', notes: 'Bulk offer' }, template)).toBe('Payment: Cash and Shipping: Meetup and Notes: Bulk offer');
    expect(generateSellingPost({ ...draft, payment: 'Cash and carry' }, 'Payment and Shipping: {{shipping}}')).toBe('');
    expect(generateSellingPost({ ...draft, shipping: 'Meetup' }, 'Payment and Shipping: {{shipping}}')).toBe('Payment and Shipping: Meetup');
    expect(generateSellingPost({ ...draft, payment: 'Cash' }, 'Payment: {{payment}} and pickup')).toBe('Payment: Cash and pickup');
    expect(generateSellingPost(draft, template)).toBe('');
    for (const separator of ['|', '·', '/']) {
      expect(generateSellingPost({ ...draft, payment: 'Cash', shipping: 'Meetup' }, `Payment: {{payment}} ${separator} Shipping: {{shipping}}`)).toBe(`Payment: Cash ${separator} Shipping: Meetup`);
      expect(generateSellingPost({ ...draft, payment: 'Cash' }, `Payment: {{payment}} ${separator} Shipping: {{shipping}}`)).toBe('Payment: Cash');
    }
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

  it('rejects invalid selected-card quantities when creating or saving a post and keeps existing history', async () => {
    const draft = selectSellingPostCard(emptySellingPost(), catalog.printings[0]);
    const existing = createSellingPostRecord(draft, 'Existing output', defaultSellingPostTemplate);
    await saveSellingPost(existing);
    for (const quantity of [0, -1, 1.5, '', '2.5']) {
      const invalid = { ...draft, cards: [{ ...draft.cards[0], quantity }] };
      expect(() => createSellingPostRecord(invalid, 'Manual output', defaultSellingPostTemplate)).toThrow('Quantity for Zoro must be a positive whole number.');
      await expect(saveSellingPost({ ...existing, id: `invalid-${quantity}`, draft: invalid })).rejects.toThrow('Quantity for Zoro must be a positive whole number.');
      expect((await readSellingPostData()).history).toEqual([existing]);
    }
    expect(createSellingPostRecord({ ...draft, cards: [{ ...draft.cards[0], quantity: '2' }] }, 'Manual output', defaultSellingPostTemplate).draft.cards[0].quantity).toBe('2');
    expect(createSellingPostRecord(emptySellingPost(), 'Manual output', defaultSellingPostTemplate).draft.cards).toEqual([]);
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

  it('migrates the v1 default and history without loss and keeps the default independent of named templates', async () => {
    await deleteSellingDatabase();
    const draft = selectSellingPostCard(emptySellingPost(), catalog.printings[0]);
    const legacyTemplate = '{{title}}\n{{cards}}\nLegacy footer';
    const history = createSellingPostRecord(draft, 'Legacy history', legacyTemplate);
    await createLegacySellingDatabase(legacyTemplate, history);
    expect(await readSellingPostData()).toEqual({ template: legacyTemplate, templates: [], selectedTemplateId: defaultSellingPostTemplateId, history: [history] });
    const named = await saveNamedSellingPostTemplate({ name: 'My sale', template: '{{cards}}' });
    expect(await readSellingPostData()).toMatchObject({ template: legacyTemplate, templates: [named], selectedTemplateId: named.id, history: [history] });
    await saveSellingPostTemplate('Default updated {{cards}}');
    await deleteNamedSellingPostTemplate(named.id);
    expect(await readSellingPostData()).toMatchObject({ template: 'Default updated {{cards}}', templates: [], selectedTemplateId: defaultSellingPostTemplateId, history: [history] });
  });

  it('creates, edits, selects and deletes named templates without saving history or changing inventory', async () => {
    await saveCatalog(catalog);
    const inventory = [{ id: 'owned', printing: catalog.printings[0], quantity: 2 }];
    await saveInventory(inventory);
    const single = await saveNamedSellingPostTemplate({ name: 'Single card', template: sellingPostTemplatePresets[0].template });
    const bundle = await saveNamedSellingPostTemplate({ name: 'Bundle', template: sellingPostTemplatePresets[1].template });
    expect(single.id).not.toBe(bundle.id);
    expect((await readSellingPostData()).templates).toEqual([bundle, single]);
    expect((await readSellingPostData()).selectedTemplateId).toBe(bundle.id);
    await selectSellingPostTemplate(single.id);
    expect((await readSellingPostData()).selectedTemplateId).toBe(single.id);
    const edited = await saveNamedSellingPostTemplate({ ...single, name: 'Weekend single', template: '{{cards}}\nUpdated' });
    expect(edited).toEqual({ ...single, name: 'Weekend single', template: '{{cards}}\nUpdated' });
    expect((await readSellingPostData()).templates).toEqual([bundle, edited]);
    await deleteNamedSellingPostTemplate(edited.id);
    expect((await readSellingPostData()).selectedTemplateId).toBe(defaultSellingPostTemplateId);
    expect((await readSellingPostData()).templates).toEqual([bundle]);
    expect((await readSellingPostData()).history).toEqual([]);
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
  });

  it('rejects invalid, duplicate and missing named templates and surfaces storage failures without overwriting data', async () => {
    const saved = await saveNamedSellingPostTemplate({ name: 'Sale', template: '{{cards}}' });
    await expect(saveNamedSellingPostTemplate({ name: ' ', template: '{{cards}}' })).rejects.toThrow('Enter a name');
    await expect(saveNamedSellingPostTemplate({ name: ' sale ', template: '{{cards}}' })).rejects.toThrow('already exists');
    await expect(saveNamedSellingPostTemplate({ name: 'Invalid', template: '{{invalid}}' })).rejects.toThrow('Unknown template field');
    await expect(saveNamedSellingPostTemplate({ id: 'missing', name: 'Missing', template: '{{cards}}' })).rejects.toThrow('no longer exists');
    await expect(selectSellingPostTemplate('missing')).rejects.toThrow('no longer exists');
    await expect(deleteNamedSellingPostTemplate(defaultSellingPostTemplateId)).rejects.toThrow('Only saved named');
    expect((await readSellingPostData()).templates).toEqual([saved]);
    const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => { throw new Error('Template storage failed'); });
    await expect(saveNamedSellingPostTemplate({ name: 'Fail', template: '{{cards}}' })).rejects.toThrow('Template storage failed');
    open.mockRestore();
    expect((await readSellingPostData()).templates).toEqual([saved]);
    expect((await readSellingPostData()).selectedTemplateId).toBe(saved.id);
    await selectSellingPostTemplate(sellingPostTemplatePresets[1].id);
    expect((await readSellingPostData()).selectedTemplateId).toBe(sellingPostTemplatePresets[1].id);
    expect((await readSellingPostData()).templates).toEqual([saved]);
  });
});
