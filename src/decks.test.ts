import { beforeEach, describe, expect, it } from 'vitest';
import { parseCatalog } from './catalog';
import { readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import type { Printing } from './model';
import {
  applyDeckImport, createDeck, deckOwnership, deleteDeck, importDecks, parseDeckExport, previewDeckImport,
  readDecks, saveDeck, searchDeckCatalog, serializeDeckExport, validateDecks,
} from './decks';

const catalog = parseCatalog('cardId,name,setId,set,variant\nOP01-001,Zoro,OP01,Romance Dawn,Standard\nOP01-001,Zoro,OP01,Romance Dawn,Foil\nOP01-001,Zoro,OP02,Other Set,Standard', 'cards.csv');
const [standard, foil, other] = catalog.printings;
const now = '2026-01-01T00:00:00.000Z';
const deck = (id = 'deck:one', name = 'Pirates', cards = [{ printing: standard, quantity: 2 }]) => createDeck(name, cards, id, now);

beforeEach(async () => {
  for (const item of await readDecks()) await deleteDeck(item.id);
});

describe('decks and versioned import/export', () => {
  it('only searches catalog printings for a nonblank deck query', () => {
    expect(searchDeckCatalog(catalog, '')).toEqual([]);
    expect(searchDeckCatalog(catalog, '   ')).toEqual([]);
    expect(searchDeckCatalog(undefined, 'Zoro')).toEqual([]);
    expect(searchDeckCatalog(catalog, ' OP01 ')).toEqual(catalog.printings);
    expect(searchDeckCatalog(catalog, 'missing')).toEqual([]);
  });

  it('persists named decks across reads and leaves inventory and catalog isolated', async () => {
    const inventory = [{ id: 'inventory:one', printing: standard, quantity: 3 }];
    await saveCatalog(catalog); await saveInventory(inventory);
    const saved = deck();
    await saveDeck(saved);
    expect(await readDecks()).toEqual([saved]);
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
    await deleteDeck(saved.id);
    expect(await readDecks()).toEqual([]);
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
  });

  it('counts exact printing and base ownership without conflating sets or unknown printings', () => {
    const unknown: Printing = { ...standard, id: 'unknown:explicit', known: false, sourceVariantId: undefined, variantLabel: undefined };
    const inventory = [
      { id: 's', printing: standard, quantity: 2 },
      { id: 'f', printing: foil, quantity: 4 },
      { id: 'o', printing: other, quantity: 8 },
      { id: 'u', printing: unknown, quantity: 3 },
    ];
    expect(deckOwnership(inventory, standard)).toEqual({ printing: 2, base: 9 });
    expect(deckOwnership(inventory, foil)).toEqual({ printing: 4, base: 9 });
    expect(deckOwnership(inventory, other)).toEqual({ printing: 8, base: 8 });
    expect(deckOwnership(inventory, unknown)).toEqual({ printing: 3 });
    expect(deckOwnership(inventory, { ...standard, id: 'another', setId: undefined, setLabel: undefined })).toEqual({ printing: 0 });
    expect(deckOwnership(inventory, { ...standard, legacyIds: [standard.id], id: 'new:standard' })).toEqual({ printing: 2, base: 9 });
  });

  it('round trips full printing data and explicit unknowns, without guessing identities', () => {
    const unknown: Printing = { id: 'unknown:manual', gameId: 'one-piece', name: 'Mystery', known: false, origin: 'manual', imageReference: 'https://example.com/art.png', cardText: { effect: null, trigger: null } };
    const full: Printing = { ...foil, sourceCardId: 'source-foil', sourceSet: 'Raw set', sourceFiles: ['cards.csv'], legacyIds: ['old:foil'], cardText: { colors: ['red'], trigger: null } };
    const saved = deck('deck:roundtrip', 'Roundtrip', [{ printing: full, quantity: 3 }, { printing: unknown, quantity: 1 }]);
    const parsed = parseDeckExport(serializeDeckExport([saved], now));
    expect(parsed).toEqual({ version: 1, exportedAt: now, decks: [saved] });
    expect(parsed.decks[0].cards[1].printing).toMatchObject({ id: 'unknown:manual', known: false, origin: 'manual', cardText: { effect: null, trigger: null } });
    expect(parsed.decks[0].cards[1].printing.cardId).toBeUndefined();
  });

  it('validates the entire import before preview and rejects duplicates, invalid quantities and versions', async () => {
    const saved = deck();
    await saveDeck(saved);
    const valid = JSON.parse(serializeDeckExport([saved], now));
    const invalid = [
      { ...valid, version: 2 },
      { ...valid, decks: [saved, saved] },
      { ...valid, decks: [{ ...saved, cards: [{ printing: standard, quantity: 0 }] }] },
      { ...valid, decks: [{ ...saved, cards: [{ printing: standard, quantity: 1 }, { printing: standard, quantity: 2 }] }] },
      { ...valid, decks: [saved, { ...deck('deck:two'), cards: [{ printing: { ...standard, known: 'yes' }, quantity: 1 }] }] },
      { ...valid, decks: [{ ...saved, updatedAt: '2026-02-30T00:00:00Z' }] },
    ];
    for (const item of invalid) expect(() => parseDeckExport(JSON.stringify(item))).toThrow();
    expect(() => parseDeckExport('{')).toThrow(/Invalid JSON/);
    expect(await readDecks()).toEqual([saved]);
    expect(() => validateDecks([{ ...saved, cards: [{ printing: { ...standard, legacyIds: [''] }, quantity: 1 }] }])).toThrow();
  });

  it('merges stable deck IDs, requires explicit conflict choices and preserves unrelated decks', async () => {
    const current = deck();
    const unrelated = deck('deck:other', 'Other', []);
    const imported = deck('deck:one', 'Imported', [{ printing: foil, quantity: 7 }]);
    const newDeck = deck('deck:new', 'New', []);
    await saveDeck(current); await saveDeck(unrelated);
    const preview = previewDeckImport([current, unrelated], [imported, newDeck, unrelated]);
    expect(preview).toMatchObject({ added: 1, unchanged: 1, conflicts: 1 });
    expect(() => applyDeckImport([current, unrelated], preview)).toThrow(/Choose how to resolve/);
    expect(await readDecks()).toHaveLength(2);
    expect(await importDecks(preview, { [current.id]: 'keep-current' })).toEqual(expect.arrayContaining([current, unrelated, newDeck]));
    expect(await importDecks(preview, { [current.id]: 'use-imported' })).toEqual(expect.arrayContaining([imported, unrelated, newDeck]));
    expect(await readDecks()).toEqual(expect.arrayContaining([imported, unrelated, newDeck]));
  });

  it('rejects stale previews atomically rather than overwriting an intervening edit', async () => {
    const current = deck();
    await saveDeck(current);
    const imported = deck(current.id, 'Imported', []);
    const preview = previewDeckImport([current], [imported]);
    await saveDeck(deck(current.id, 'Intervening', []));
    await expect(importDecks(preview, { [current.id]: 'use-imported' })).rejects.toThrow(/changed since preview/);
    expect((await readDecks())[0].name).toBe('Intervening');
  });

  it('allows free-form empty lists and quantities beyond game rules but rejects nonpositive values', () => {
    expect(deck('empty', 'Empty', []).cards).toEqual([]);
    expect(deck('large', 'Large', [{ printing: standard, quantity: 99 }]).cards[0].quantity).toBe(99);
    expect(() => createDeck('Invalid', [{ printing: standard, quantity: '1.5' }])).toThrow();
    expect(() => createDeck('', [])).toThrow();
  });
});
