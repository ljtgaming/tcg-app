import { describe, expect, it } from 'vitest';
import type { InventoryRow, Printing } from './model';
import { parseCatalog } from './catalog';
import publicCatalog from '../public/catalog/one-piece.csv?raw';
import {
  applyInventoryRestore, createInventoryBackup, inventoryBackupLastExportKey, parseInventoryBackup,
  previewInventoryRestore, readLastInventoryExport, recordInventoryExport, serializeInventoryBackup, validateInventoryRows,
} from './inventory-backup';

const timestamp = '2026-12-21T04:22:22.368Z';
const printing: Printing = {
  id: 'manual:stable', gameId: 'one-piece', name: 'Custom card', cardId: 'OP01-001', sourceCardId: 'OP01-001_p1',
  setId: 'OP-01', setLabel: 'Romance Dawn', sourceSet: '[{"name":"Romance Dawn"}]', sourceVariantId: 'p1',
  variantLabel: 'Parallel', imageReference: 'https://example.com/OP01-001_p1.png', known: false, origin: 'manual',
  sourceFiles: ['series.csv'], cardText: { colors: ['Red', 'Blue'], effect: null, trigger: 'A trigger', cost: '0' },
};
const row = (id = 'row-1', quantity = 2, overrides: Partial<InventoryRow> = {}): InventoryRow => ({
  id, printing, quantity, language: 'English', finish: 'Foil', location: 'Binder', notes: 'Custom', ...overrides,
});

describe('inventory backup data', () => {
  it('strips legacy condition values from imports and exports without dropping the row', () => {
    const legacy = { ...row(), condition: 'Near Mint' };
    const parsed = parseInventoryBackup(JSON.stringify({ version: 1, exportedAt: timestamp, rows: [legacy] }));
    expect(parsed.rows).toEqual([row()]);
    expect(parsed.rows[0]).not.toHaveProperty('condition');
    expect(JSON.parse(serializeInventoryBackup([legacy], timestamp)).rows[0]).not.toHaveProperty('condition');
    expect(() => parseInventoryBackup(JSON.stringify({ version: 1, exportedAt: timestamp, rows: [{ ...row(), condition: 3 }] }))).toThrow(/condition.*string/);
  });

  it('round trips custom and explicitly unknown data and leaves missing fields unknown', () => {
    const second = row('row-2', 1, { printing: { id: 'unknown:stable', gameId: 'other', name: 'Unknown', known: false, origin: 'catalog' }, notes: undefined });
    const serialized = serializeInventoryBackup([row(), second], timestamp);
    expect(JSON.parse(serialized)).toEqual({ version: 1, exportedAt: timestamp, rows: [row(), { ...second, notes: undefined }] });
    expect(parseInventoryBackup(serialized)).toEqual(createInventoryBackup([row(), second], timestamp));
    expect(parseInventoryBackup(serialized).rows[1].printing).toEqual(second.printing);
    expect(parseInventoryBackup(serialized).rows[0].printing.cardText?.effect).toBeNull();
    expect(parseInventoryBackup(serialized).rows[0].printing.cardText?.trigger).toBe('A trigger');
  });

  it('round trips public catalog aliases through export, merge and replacement', () => {
    const catalogPrinting = parseCatalog(publicCatalog, 'public:one-piece.csv').printings.find((entry) => entry.cardId === 'EB01-009' && entry.sourceVariantId === 'p1');
    if (!catalogPrinting?.legacyIds?.length) throw new Error('Expected a public catalog printing with aliases.');
    const owned = row('public', 3, { printing: catalogPrinting });
    const serialized = serializeInventoryBackup([owned], timestamp);
    expect(JSON.parse(serialized).rows[0].printing.legacyIds).toEqual(catalogPrinting.legacyIds);
    const restored = parseInventoryBackup(serialized).rows;
    expect(restored).toEqual([owned]);
    expect(applyInventoryRestore([], previewInventoryRestore([], restored))).toEqual([owned]);
    expect(applyInventoryRestore([row()], previewInventoryRestore([row()], restored, 'replace'))).toEqual([owned]);
    expect(applyInventoryRestore([owned], previewInventoryRestore([owned], restored))).toEqual([owned]);
    expect(previewInventoryRestore([owned], restored)).toMatchObject({ unchanged: 1, conflicts: 0 });
    const edited = { ...owned, quantity: 4 };
    expect(applyInventoryRestore([owned], previewInventoryRestore([owned], [edited]), { public: { choice: 'edit-manually', edited } })).toEqual([edited]);
    expect(createInventoryBackup([row('empty', 1, { printing: { ...printing, legacyIds: [] } })], timestamp).rows[0].printing.legacyIds).toEqual([]);
  });

  it('rejects invalid files and every invalid row before exposing a preview', () => {
    const invalid = [
      ['{', /Invalid JSON/], ['[]', /must be an object/],
      [JSON.stringify({ version: 2, exportedAt: timestamp, rows: [] }), /Unsupported/],
      [JSON.stringify({ version: 1, exportedAt: '2026-02-30T00:00:00Z', rows: [] }), /timestamp/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [], catalog: [] }), /unsupported field/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), row('row-2', 0)] }), /Row 2.quantity/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), row()] }), /duplicates/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), row('row-2', 2, { printing: { ...printing, origin: 'catalog' } })] }), /reuses printing ID/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), { ...row('row-2', 2), printing: { ...printing, cardText: { colors: [3] } } }] }), /array of strings/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), { ...row('row-2', 2), printing: { ...printing, legacyIds: 'alias' } }] }), /legacyIds.*array of strings/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), { ...row('row-2', 2), printing: { ...printing, legacyIds: [3] } }] }), /legacyIds.*array of strings/],
      [JSON.stringify({ version: 1, exportedAt: timestamp, rows: [row(), { ...row('row-2', 2), printing: { ...printing, legacyIds: [' '] } }] }), /legacyIds.*non-empty/],
    ] as const;
    for (const [text, error] of invalid) expect(() => parseInventoryBackup(text)).toThrow(error);
    expect(() => validateInventoryRows([{ ...row(), printing: { ...printing, known: undefined } }])).toThrow(/known/);
    expect(() => validateInventoryRows([{ ...row(), printing: { ...printing, sourceVariantId: 3 } }])).toThrow(/sourceVariantId/);
    expect(() => validateInventoryRows([{ ...row(), quantity: 1.5 }])).toThrow(/quantity/);
    expect(parseInventoryBackup(serializeInventoryBackup([], timestamp)).rows).toEqual([]);
  });

  it('merges with explicit conflict choices and never adds matching quantities', () => {
    const current = [row(), row('untouched', 4, { printing: { ...printing, id: 'other' } })];
    const imported = [row('row-1', 5), row('new', 3, { printing: { ...printing, id: 'new-printing' } })];
    const preview = previewInventoryRestore(current, imported);
    expect(preview).toMatchObject({ mode: 'merge', added: 1, conflicts: 1, unchanged: 0, removed: 0 });
    expect(applyInventoryRestore(current, preview)).toEqual([current[0], current[1], imported[1]]);
    expect(applyInventoryRestore(current, preview, { 'row-1': { choice: 'use-imported' } })).toEqual([imported[0], current[1], imported[1]]);
    const edited = { ...current[0], quantity: 7, notes: 'Edited' };
    expect(applyInventoryRestore(current, preview, { 'row-1': { choice: 'edit-manually', edited } })).toEqual([edited, current[1], imported[1]]);
    expect(() => applyInventoryRestore(current, preview, { 'row-1': { choice: 'edit-manually', edited: { ...edited, quantity: 0 } } })).toThrow(/quantity/);
    expect(current[0].quantity).toBe(2);
  });

  it('matches fallback rows only by stable printing and tracked details, preserving distinct rows and fields', () => {
    const current = [row('old', 2), row('separate', 4)];
    const imported = [row('new', 6), row('different', 1, { location: 'Box' }), row('variant', 8, { printing: { ...printing, id: 'variant' } })];
    const preview = previewInventoryRestore(current, imported);
    expect(preview).toMatchObject({ conflicts: 1, added: 2 });
    expect(applyInventoryRestore(current, preview)).toEqual([...current, imported[1], imported[2]]);
    expect(applyInventoryRestore(current, preview, { new: { choice: 'use-imported' } })).toEqual([current[1], imported[0], imported[1], imported[2]]);
    expect(previewInventoryRestore([row('old')], [row('new')]).unchanged).toBe(1);
  });

  it('requires explicit replacement in the UI but returns only imported rows in replacement mode', () => {
    const current = [row(), row('removed', 4)];
    const imported = [row('row-1', 7)];
    const preview = previewInventoryRestore(current, imported, 'replace');
    expect(preview).toMatchObject({ removed: 1, conflicts: 1 });
    expect(applyInventoryRestore(current, preview)).toEqual(imported);
    expect(applyInventoryRestore(current, previewInventoryRestore(current, [], 'replace'))).toEqual([]);
  });

  it('tracks the last export separately and surfaces read/write failures', () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    expect(readLastInventoryExport(storage)).toBeUndefined();
    recordInventoryExport(timestamp, storage);
    expect(values.get(inventoryBackupLastExportKey)).toBe(timestamp);
    expect(readLastInventoryExport(storage)).toBe(timestamp);
    expect(() => readLastInventoryExport({ getItem: () => { throw new Error('blocked'); } })).toThrow(/blocked/);
    expect(() => recordInventoryExport(timestamp, { setItem: () => { throw new Error('quota'); } })).toThrow(/quota/);
  });
});
