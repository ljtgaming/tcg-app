import { describe, expect, it } from 'vitest';
import { parseCatalog, unknownPrinting } from './catalog';
import { addToInventory, changeInventoryQuantity, editInventoryRow, newId, positiveQuantity, printingInventory, relatedPrintings, removeInventoryRow } from './model';
import fixture from './fixtures/catalog.csv?raw';

describe('inventory model', () => {
  const printings = parseCatalog(fixture, 'fixture.csv').printings;

  it('validates quantity and keeps distinct printings and tracked details separate', () => {
    expect([0, -1, 1.5, '1.5', '', '1e2'].map(positiveQuantity)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
    expect(positiveQuantity('2')).toBe(2);
    const first = addToInventory([], printings[0], 2, { location: 'Binder' });
    const second = addToInventory(first, printings[1], 1, { location: 'Binder' });
    const third = addToInventory(second, printings[0], 1, { location: 'Box' });
    expect(third).toHaveLength(3);
    expect(new Set(third.map((row) => row.id)).size).toBe(3);
  });

  it('requires a choice for matching rows and supports an increase or separate row', () => {
    const rows = addToInventory([], printings[0], 2, {});
    expect(() => addToInventory(rows, printings[0], 1, {})).toThrow(/Choose/);
    expect(addToInventory(rows, printings[0], 3, {}, rows[0].id)[0].quantity).toBe(5);
    expect(addToInventory(rows, printings[0], 3, {}, undefined, true)).toHaveLength(2);
    expect(rows[0].quantity).toBe(2);
  });

  it('edits only the selected row and preserves its printing and other rows', () => {
    const original = addToInventory([], printings[0], 2, { language: 'English', notes: 'Old' });
    const rows = addToInventory(original, printings[0], 3, { language: 'English', location: 'Box' }, undefined, true);
    const edited = editInventoryRow(rows, rows[0].id, 4, { language: 'Japanese', finish: 'Foil', location: ' Binder ', notes: '' });
    expect(edited[0]).toEqual({ id: rows[0].id, printing: rows[0].printing, quantity: 4, language: 'Japanese', finish: 'Foil', location: 'Binder', notes: undefined });
    expect(edited[0].printing).toBe(rows[0].printing);
    expect(edited[1]).toBe(rows[1]);
    expect(rows[0]).toEqual(original[0]);
    expect(() => editInventoryRow(rows, rows[0].id, 0, {})).toThrow(/positive whole number/);
    expect(() => editInventoryRow(rows, rows[0].id, 1.5, {})).toThrow(/positive whole number/);
    expect(() => editInventoryRow(rows, 'missing', 2, {})).toThrow(/no longer exists/);
  });

  it('steps one copy without changing other rows or tracked fields and guards the last copy and maximum', () => {
    const first = { ...addToInventory([], printings[0], 1, { language: 'English', location: ' Binder ' })[0], id: 'first' };
    const second = { ...addToInventory([], printings[0], 3, {})[0], id: 'second' };
    const rows = [first, second];
    expect(() => changeInventoryQuantity(rows, 'first', -1)).toThrow('Use Remove to delete the last copy.');
    expect(() => changeInventoryQuantity(rows, 'missing', 1)).toThrow('The selected inventory row no longer exists.');
    expect(changeInventoryQuantity(rows, 'first', 1)).toEqual([{ ...first, quantity: 2 }, second]);
    expect(changeInventoryQuantity(rows, 'second', -1)).toEqual([first, { ...second, quantity: 2 }]);
    expect(() => changeInventoryQuantity([{ ...first, quantity: Number.MAX_SAFE_INTEGER }], 'first', 1)).toThrow('The resulting quantity is too large.');
    expect(rows).toEqual([first, second]);
  });

  it('removes only the selected row without merging or changing manual and unknown identities', () => {
    const unknown = unknownPrinting(printings[0]);
    const manual = { ...printings[0], id: 'manual:stable', origin: 'manual' as const };
    const rows = addToInventory(addToInventory(addToInventory([], unknown, 2, {}), manual, 3, {}), printings[1], 4, {});
    expect(removeInventoryRow(rows, rows[0].id)).toEqual(rows.slice(1));
    expect(removeInventoryRow(rows, rows[1].id).map((row) => row.printing.id)).toEqual([unknown.id, printings[1].id]);
    expect(() => removeInventoryRow(rows, 'missing')).toThrow(/no longer exists/);
    expect(rows).toHaveLength(3);
  });

  it('keeps explicitly unknown and manual identities stable and distinct', () => {
    const unknown = unknownPrinting(printings[0]);
    expect(unknownPrinting(printings[0]).id).toBe(unknown.id);
    expect(unknownPrinting(printings[1]).id).not.toBe(unknown.id);
    expect(newId('manual')).not.toBe(newId('manual'));
  });

  it('groups explicitly unknown copies only with their matching catalog printing', () => {
    const unknown = unknownPrinting(printings[0]);
    const rows = addToInventory(addToInventory(addToInventory([], printings[0], 2, {}), unknown, 3, {}), printings[1], 4, {});
    expect(printingInventory(rows, printings[0]).map((row) => row.quantity)).toEqual([2, 3]);
    expect(printingInventory(rows, unknown).map((row) => row.quantity)).toEqual([3]);
    expect(printingInventory(rows, printings[1]).map((row) => row.quantity)).toEqual([4]);
  });

  it('shows related catalog printings by game and card ID without merging variants or manual entries', () => {
    const catalog = parseCatalog(fixture, 'fixture.csv');
    expect(relatedPrintings(catalog, printings[0]).map((printing) => printing.id)).toEqual([printings[1].id]);
    expect(relatedPrintings(catalog, printings[1], true).map((printing) => printing.id)).toEqual([printings[0].id, printings[1].id]);
    expect(relatedPrintings(catalog, unknownPrinting(printings[0])).map((printing) => printing.id)).toEqual([printings[1].id]);
    expect(relatedPrintings(catalog, { ...printings[0], origin: 'manual' })).toEqual([]);
    expect(relatedPrintings(catalog, { ...printings[0], gameId: 'other' })).toEqual([]);
  });
});
