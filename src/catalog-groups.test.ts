import { describe, expect, it } from 'vitest';
import { artworkReferences, catalogGroupKey, detailPrintingGroups, galleryPrintings, groupCatalog, groupInventory } from './catalog-groups';
import type { InventoryRow, Printing } from './model';

const printing = (id: string, cardId: string | undefined, setId: string | undefined, sourceVariantId?: string): Printing => ({ id, cardId, setId, sourceVariantId, gameId: 'one-piece', name: id, known: true, origin: 'catalog' });

describe('catalog visual grouping', () => {
  it('groups source variants by base card and set but never changes their records', () => {
    const parallel = printing('parallel', 'OP01-001', 'OP-01', 'p1');
    const base = printing('base', 'OP01-001', 'OP-01');
    const reprint = printing('reprint', 'OP01-001', 'EB-01', 'p1');
    const manual = { ...printing('manual', 'OP01-001', 'OP-01'), origin: 'manual' as const };
    expect(groupCatalog([parallel, base, reprint, manual])).toEqual([
      { key: catalogGroupKey(base), printing: base, printings: [base, parallel] },
      { key: catalogGroupKey(reprint), printing: reprint, printings: [reprint] },
      { key: catalogGroupKey(manual), printing: manual, printings: [manual] },
    ]);
    expect(galleryPrintings(base, [parallel, base, reprint])).toEqual([parallel, base]);
    expect(parallel.id).toBe('parallel');
  });

  it('does not combine missing card IDs or set identities', () => {
    const items = [printing('a', undefined, 'OP-01'), printing('b', undefined, 'OP-01'), printing('c', 'OP01-001', undefined), printing('d', 'OP01-001', 'OP-01')];
    expect(groupCatalog(items)).toHaveLength(4);
  });

  it('exposes every supplied artwork reference without inventing variant identities', () => {
    const item = { ...printing('a', 'X', 'OP-01'), imageReference: JSON.stringify(['https://example.com/a.png', 'https://example.com/b.png']), setLabel: JSON.stringify([{ name: 'Set', imageUrl: ['https://example.com/b.png', 'https://example.com/c.png'] }]) };
    expect(artworkReferences(item)).toEqual(['https://example.com/a.png', 'https://example.com/b.png', 'https://example.com/c.png']);
    expect(item.sourceVariantId).toBeUndefined();
  });

  it('groups detail artwork by set and keeps cross-set reprints distinct', () => {
    const current = printing('p1', 'X', 'A', 'p1');
    const parallel = printing('r1', 'X', 'A', 'r1');
    const reprint = printing('reprint', 'X', 'B');
    expect(detailPrintingGroups(current, [parallel, reprint])).toEqual([
      { key: 'A', label: 'A', printings: [current, parallel] },
      { key: 'B', label: 'B', printings: [reprint] },
    ]);
    expect(detailPrintingGroups({ ...current, origin: 'manual' }, [parallel])).toEqual([]);
  });

  it('keeps catalog set and variant order when the selected printing changes', () => {
    const first = printing('first', 'X', 'A', 'p1');
    const second = printing('second', 'X', 'A', 'r1');
    const reprint = printing('reprint', 'X', 'B');
    const catalog = [first, second, reprint];
    expect(detailPrintingGroups(first, catalog).map((group) => group.key)).toEqual(['A', 'B']);
    expect(detailPrintingGroups(reprint, catalog).map((group) => group.key)).toEqual(['A', 'B']);
    expect(detailPrintingGroups(second, catalog)[0].printings.map((item) => item.id)).toEqual(['first', 'second']);
  });

  it('groups known owned variants across sets without merging rows and isolates unknown/custom entries', () => {
    const standard = printing('standard', 'OP01-001', 'A', 'base');
    const foil = printing('foil', 'OP01-001', 'A', 'p1');
    const reprint = printing('reprint', 'OP01-001', 'B', 'base');
    const other = printing('other', 'OP01-002', 'A', 'base');
    const unknown = { ...standard, id: 'unknown:one', known: false };
    const manual = { ...standard, id: 'manual:one', origin: 'manual' as const };
    const row = (id: string, item: Printing, location?: string): InventoryRow => ({ id, printing: item, quantity: 2, location });
    const rows = [row('a', standard, 'Binder'), row('b', foil, 'Box'), row('c', standard, 'Box'), row('d', reprint), row('e', other), row('f', unknown), row('g', unknown), row('h', manual), row('i', manual)];
    const groups = groupInventory(rows);
    expect(groups.map((group) => group.rows.map((item) => item.id))).toEqual([['a', 'b', 'c', 'd'], ['e'], ['f'], ['g'], ['h'], ['i']]);
    expect(groups[0].printing).toBe(standard);
    expect(groups[0].rows).toEqual(rows.slice(0, 4));
    expect(rows).toHaveLength(9);
    expect(groupInventory([])).toEqual([]);
  });
});
