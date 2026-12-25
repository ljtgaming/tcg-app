import { describe, expect, it } from 'vitest';
import { mergeCatalog, parseCatalog, searchCatalog, unknownPrinting } from './catalog';
import { printingLabel } from './model';
import fixture from './fixtures/catalog.csv?raw';
import publicCatalog from '../public/catalog/one-piece.csv?raw';

function csv(rows: object[]): string {
  const header = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  return [header.join(','), ...rows.map((row) => header.map((key) => escape((row as Record<string, unknown>)[key])).join(','))].join('\n');
}

function embedded(variants: object[], top: object = {}): string {
  return csv([{ cardId: 'X', name: 'Example', sourceCardId: 'X_p1', sourceVariantId: 'p1', cardset: 'Set', ...top, variants: JSON.stringify(variants) }]);
}

describe('catalog CSV', () => {
  it('preserves distinct source variants and known set details', () => {
    const catalog = parseCatalog(fixture, 'series.csv');
    const luffy = searchCatalog(catalog, 'OP16-015');
    expect(luffy).toHaveLength(2);
    expect(luffy[0].id).not.toBe(luffy[1].id);
    expect(luffy.map((printing) => printing.sourceVariantId)).toEqual(['p1', 'r1']);
    expect(luffy[0]).toMatchObject({ cardId: 'OP16-015', sourceCardId: 'OP16-015_p1', setId: 'OP-16', known: true });
    expect(luffy[0].imageReference).toBe('https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP16-015_p1.png');
    expect(searchCatalog(catalog, 'show')[0].name).toContain("Let's Show 'Em,");
  });

  it('distinguishes explicit Standard variants from missing variant metadata', () => {
    const standard = parseCatalog('cardId,name,cardset,variant\nX,Example,Set,Standard', 'standard.csv').printings[0];
    const missing = parseCatalog('cardId,name,cardset\nX,Example,Set', 'missing.csv').printings[0];
    const base = parseCatalog(embedded([{ sourceCardId: 'X', sourceVariantId: '-', cardset: 'Set' }]), 'base.csv').printings.find((printing) => printing.id.endsWith(',"base",""]'));
    expect(printingLabel(standard)).toBe('Standard');
    expect(printingLabel(missing)).toBe('Variant not specified');
    expect(base).toBeDefined();
    if (base) expect(printingLabel(base)).toBe('Standard');
  });

  it('does not infer exact printing from an image or merge unknown candidates', () => {
    const catalog = parseCatalog('cardId,name,cardset,image\nX,Card,Set,one.png\nX,Card,Set,two.png', 'edited.csv');
    expect(catalog.printings).toHaveLength(2);
    expect(catalog.printings.every((printing) => !printing.known)).toBe(true);
    expect(unknownPrinting(catalog.printings[0]).id).not.toBe(unknownPrinting(catalog.printings[1]).id);
    expect(unknownPrinting(catalog.printings[0]).id).toBe(unknownPrinting(catalog.printings[0]).id);
    expect(unknownPrinting(catalog.printings[0]).imageReference).toBe(catalog.printings[0].imageReference);
    expect(parseCatalog('cardId,name\nX,Card', 'x.csv').printings[0].known).toBe(false);
  });

  it('preserves separate series and rejects invalid files without altering current data', () => {
    const first = parseCatalog(fixture, 'first.csv');
    const second = parseCatalog('cardId,name,cardset\nST01-001,New,Starter', 'second.csv');
    const merged = mergeCatalog(first, second);
    expect(merged.printings).toHaveLength(5);
    expect(merged.sources).toEqual(['first.csv', 'second.csv']);
    expect(first.printings).toHaveLength(4);
    expect(() => parseCatalog('cardId,name\nX,"unfinished', 'bad.csv')).toThrow(/quote/);
    expect(() => parseCatalog('cardId,name\nX,Name,extra', 'bad.csv')).toThrow(/row 2/);
    expect(() => parseCatalog('cardId,cardId\nX,X', 'bad.csv')).toThrow(/duplicate/);
    expect(() => parseCatalog('notacard\nX', 'bad.csv')).toThrow(/cardId or name/);
  });

  it('keeps a stable ID when an explicitly identified printing changes image URL', () => {
    const first = parseCatalog('cardId,name,setId,variantId,image\nX,Card,Set,parallel,one.png', 'x.csv');
    const second = parseCatalog('cardId,name,setId,variantId,image\nX,Card,Set,parallel,two.png', 'x.csv');
    expect(first.printings[0].id).toBe(second.printings[0].id);
    expect(mergeCatalog(first, second).printings).toHaveLength(1);
  });

  it('refreshes an existing file while retaining other series and provenance', () => {
    const first = parseCatalog('cardId,name\nX,Old', 'first.csv');
    const second = parseCatalog('cardId,name\nY,Other', 'second.csv');
    const merged = mergeCatalog(first, second);
    const refresh = parseCatalog('cardId,name\nZ,New', 'first.csv');
    const refreshed = mergeCatalog(merged, refresh);
    expect(refreshed.printings.map((printing) => printing.cardId)).toEqual(['Y', 'Z']);
    expect(refreshed.sources).toEqual(['first.csv', 'second.csv']);
    const sameName = parseCatalog('cardId,name,setId\nA,First,SET-A', 'same.csv');
    const otherSeries = parseCatalog('cardId,name,setId\nB,Second,SET-B', 'same.csv');
    expect(mergeCatalog(sameName, otherSeries).printings).toHaveLength(2);
  });

  it('formats structured set data and selects the set and image matching a source variant', () => {
    const base = 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/EB01-009';
    const sets = [
      { name: '-ONE PIECE CARD THE BEST vol.2- [PRB-02]', imageUrl: [`${base}_p1.png`, `${base}_r1.png`] },
      { name: '-Memorial Collection- [EB-01]', imageUrl: [`${base}.png`] },
    ];
    const data = JSON.stringify(sets);
    const csv = `cardId,name,cardset\nEB01-009_p1,Example,"${data.replace(/"/g, '""')}"`;
    const printing = parseCatalog(csv, 'sets.csv').printings[0];
    expect(printing).toMatchObject({ setId: 'PRB-02', setLabel: sets[0].name, sourceVariantId: 'p1', imageReference: `${base}_p1.png`, sourceSet: data, known: true });
    const basePrinting = parseCatalog(`cardId,name,cardset,image\nEB01-009,Example,"${data.replace(/"/g, '""')}",${base}.png`, 'sets.csv').printings[0];
    expect(basePrinting).toMatchObject({ setId: 'EB-01', setLabel: sets[1].name, imageReference: `${base}.png` });
    const ambiguous = parseCatalog(`cardId,name,cardset\nEB01-009,Example,"${data.replace(/"/g, '""')}"`, 'sets.csv').printings[0];
    expect(ambiguous.known).toBe(false);
    expect(ambiguous.setId).toBeUndefined();
    expect(ambiguous.setLabel).toBe(`${sets[0].name} / ${sets[1].name}`);
    expect(ambiguous.imageReference).toBeUndefined();
  });

  it('does not expose malformed set objects and accepts a serialized image list only when unambiguous', () => {
    const broken = parseCatalog('cardId,name,cardset\nX,Example,"{not valid JSON}"', 'bad-set.csv').printings[0];
    expect(broken.setLabel).toBeUndefined();
    expect(broken.known).toBe(false);
    const images = JSON.stringify(['https://example.com/X_p1.png?test=1', 'https://example.com/X_r1.png']);
    const csv = `cardId,name,image\nX_p1,Example,"${images.replace(/"/g, '""')}"`;
    expect(parseCatalog(csv, 'images.csv').printings[0].imageReference).toBe('https://example.com/X_p1.png');
  });

  it('retains card text, explicit absence, stats, and source data without affecting printing identity', () => {
    const catalog = parseCatalog(fixture, 'series.csv');
    const luffy = searchCatalog(catalog, 'OP16-015');
    expect(luffy[0].cardText).toMatchObject({ classification: 'CHARACTER', cost: '4', life: '4', power: '6000', colors: ['Red'], trigger: null, language: 'English', sourceUrl: 'https://asia-en.onepiece-cardgame.com/cardlist/?series=556116' });
    expect(luffy[0].cardText?.effect).toContain("[On Your Opponent's Attack]");
    expect(luffy[0].cardText?.counter).toBeUndefined();
    expect(searchCatalog(catalog, 'OP16-019')[0].cardText?.trigger).toBe('[Trigger] Your Leader gains +1000 power during this turn.');
    const withoutText = parseCatalog('cardId,name,cardset\nOP16-015_p1,Monkey.D.Luffy,-THE TIME OF BATTLE- [OP-16]', 'other.csv').printings[0];
    expect(withoutText.cardText).toBeUndefined();
    expect(withoutText.id).toBe(luffy[0].id);
  });

  it('keeps unknown text distinct from explicit absence and preserves raw counter and language', () => {
    const csv = 'cardId,name,card type,japanese name,color1,color2,counter,description,trigger,text language,source url\nX,Card,CHARACTER,日本語,Red,Green,1000,No effect,No trigger,ja,javascript:alert(1)\nY,Card,EVENT,,,,,,,English,https://example.com/card';
    const [first, second] = parseCatalog(csv, 'edited.csv').printings;
    expect(first.cardText).toEqual({ classification: 'CHARACTER', japaneseName: '日本語', colors: ['Red', 'Green'], counter: '1000', effect: null, trigger: null, language: 'Japanese' });
    expect(second.cardText).toEqual({ classification: 'EVENT', language: 'English', sourceUrl: 'https://example.com/card' });
    expect(parseCatalog('cardId,name,effect,trigger\nX,Card,-,', 'missing.csv').printings[0].cardText).toEqual({ effect: null });
  });

  it('expands base, parallel, alternate, promo and reprint relationships without guessing from images', () => {
    const image = (suffix = '') => `https://example.com/X${suffix}.png`;
    const entry = (id: string, variant: string, set: string, suffix: string) => ({ sourceCardId: id, sourceVariantId: variant, cardset: [{ name: set, imageUrl: [image(suffix)] }] });
    const catalog = parseCatalog(embedded([
      entry('X_p1', 'p1', 'Set', '_p1'), entry('X', '-', 'Set', ''), entry('X_p2', 'p2', 'Alternate set', '_p2'),
      entry('X_p3', 'p3', 'Promo set', '_p3'), entry('X_r1', 'r1', 'Reprint set', '_r1'),
    ]), 'variants.csv');
    expect(catalog.printings).toHaveLength(5);
    expect(new Set(catalog.printings.map((printing) => printing.id)).size).toBe(5);
    expect(catalog.printings.map((printing) => printing.sourceVariantId)).toEqual(['p1', undefined, 'p2', 'p3', 'r1']);
    expect(catalog.printings.map((printing) => printing.sourceCardId)).toEqual(['X_p1', 'X', 'X_p2', 'X_p3', 'X_r1']);
    expect(catalog.printings.every((printing) => printing.known && printing.cardId === 'X')).toBe(true);
    expect(catalog.printings[1]).toMatchObject({ setLabel: 'Set', imageReference: image() });
    expect(catalog.printings[0].id).toBe(parseCatalog('cardId,name,set,variantId\nX,Example,Set,p1', 'flat.csv').printings[0].id);
    expect(catalog.printings[1].id).toBe(parseCatalog(embedded([
      entry('X_p1', 'p1', 'Set', '_p1'), entry('X', '-', 'Set', '_new'), entry('X_p2', 'p2', 'Alternate set', '_p2'),
    ]), 'variants.csv').printings[1].id);
    const ambiguous = parseCatalog(embedded([{ sourceCardId: 'X_p1', sourceVariantId: 'p1', cardset: [{ name: 'Set', imageUrl: [image('_p1'), image('_other')] }] }]), 'ambiguous.csv').printings[0];
    expect(ambiguous).toMatchObject({ known: true, sourceVariantId: 'p1', imageReference: image('_p1') });
    expect(unknownPrinting(ambiguous).id).not.toBe(ambiguous.id);
  });

  it('keeps the legacy top-level and unknown IDs and upgrades a saved ambiguous base without erasing inventory', () => {
    const topSet = JSON.stringify([{ name: 'Base set', imageUrl: ['https://example.com/X.png', 'https://example.com/X_p1.png'] }, { name: 'Another set', imageUrl: ['https://example.com/X_p2.png'] }]);
    const top = { sourceCardId: 'X', sourceVariantId: '', cardset: topSet };
    const variants = [
      { sourceCardId: 'X', sourceVariantId: '-', cardset: [{ name: 'Base set', imageUrl: ['https://example.com/X.png'] }] },
      { sourceCardId: 'X_p1', sourceVariantId: 'p1', cardset: [{ name: 'Base set', imageUrl: ['https://example.com/X_p1.png'] }] },
    ];
    const old = parseCatalog(csv([{ cardId: 'X', name: 'Example', ...top }]), 'same.csv');
    const expanded = parseCatalog(embedded(variants, top), 'same.csv');
    expect(old.printings[0].known).toBe(false);
    expect(expanded.printings[0]).toMatchObject({ id: old.printings[0].id, setLabel: 'Base set', known: true });
    expect(expanded.printings[0].legacyIds).toContain(unknownPrinting(old.printings[0]).id);
    const merged = mergeCatalog(old, expanded);
    expect(merged.printings[0].id).toBe(old.printings[0].id);
    expect(merged.printings).toHaveLength(2);
    expect(mergeCatalog(merged, expanded).printings).toEqual(merged.printings);
    expect(old.printings[0].known).toBe(false);
  });

  it('preserves separate sets for the same source variant and repairs visibly split set labels without guessing', () => {
    const image = 'https://example.com/X_r1.png';
    const catalog = parseCatalog(embedded([{ sourceCardId: 'X_r1', sourceVariantId: 'r1', cardset: [{ name: 'First [A]', imageUrl: [image] }, { name: 'Second [B]', imageUrl: [image] }] }], { sourceCardId: 'X_r1', sourceVariantId: 'r1' }), 'sets.csv');
    expect(catalog.printings.map((printing) => printing.setId)).toEqual(['A', 'B']);
    expect(new Set(catalog.printings.map((printing) => printing.id)).size).toBe(2);
    expect(catalog.printings.every((printing) => printing.known)).toBe(true);
    const split = parseCatalog(embedded([{ sourceCardId: 'X_p1', sourceVariantId: 'p1', cardset: [{ name: '-Green', imageUrl: [image] }, { name: 'Yellow Yamato- [ST-28]', imageUrl: [] }] }]), 'split.csv').printings[0];
    expect(split).toMatchObject({ setId: 'ST-28', setLabel: '-Green, Yellow Yamato- [ST-28]', known: true, imageReference: image });
    expect(split.sourceSet).toContain('Yellow Yamato');
  });

  it('rejects invalid embedded data and never uses image-only entries as printing identities', () => {
    expect(() => parseCatalog(csv([{ cardId: 'X', name: 'Example', variants: '{bad' }]), 'bad.csv')).toThrow(/invalid variants JSON/);
    expect(() => parseCatalog(csv([{ cardId: 'X', name: 'Example', variants: '{}' }]), 'bad.csv')).toThrow(/variants must be an array/);
    expect(() => parseCatalog(embedded([{ imageUrl: 'https://example.com/X_p1.png' }]), 'bad.csv')).toThrow(/no source printing identity/);
    expect(parseCatalog(csv([{ cardId: 'X', name: 'Example', variants: '[]' }]), 'empty.csv').printings).toHaveLength(1);
    expect(parseCatalog(embedded([{ sourceCardId: 'X_p1', sourceVariantId: 'p1' }], { cardset: '' }), 'missing.csv').printings[0].known).toBe(false);
  });

  it('retains an alias for a prior flat base import and a saved printing when refresh changes its image', () => {
    const flat = parseCatalog('cardId,name,setId,image\nX,Example,SET,https://example.com/X.png', 'same.csv');
    const rows = (image: string) => embedded([
      { sourceCardId: 'X_p1', sourceVariantId: 'p1', cardset: [{ name: 'Set [SET]', imageUrl: ['https://example.com/X_p1.png'] }] },
      { sourceCardId: 'X', sourceVariantId: '-', cardset: [{ name: 'Set [SET]', imageUrl: [image] }] },
    ]);
    const first = parseCatalog(rows('https://example.com/X.png'), 'same.csv');
    const saved = mergeCatalog(flat, first);
    expect(saved.printings.find((printing) => printing.cardId === 'X' && !printing.sourceVariantId)?.id).toBe(flat.printings[0].id);
    const refreshed = mergeCatalog(saved, parseCatalog(rows('https://example.com/new.png'), 'same.csv'));
    expect(refreshed.printings.find((printing) => printing.cardId === 'X' && !printing.sourceVariantId)).toMatchObject({ id: flat.printings[0].id, imageReference: 'https://example.com/new.png' });
  });

  it('expands the bundled public CSV and retains the 3,031 legacy top-level identities', () => {
    const withoutVariants = publicCatalog.replace('variants', 'ignoredvariants');
    const old = parseCatalog(withoutVariants, 'public:one-piece.csv');
    const expanded = parseCatalog(publicCatalog, 'public:one-piece.csv');
    expect(old.printings).toHaveLength(3031);
    expect(expanded.printings).toHaveLength(5256);
    expect(new Set(expanded.printings.map((printing) => printing.id)).size).toBe(expanded.printings.length);
    expect(old.printings.every((printing) => expanded.printings.some((other) => other.id === printing.id))).toBe(true);
    expect(expanded.printings.filter((printing) => printing.known)).toHaveLength(5256);
    expect(mergeCatalog(old, expanded).printings).toHaveLength(5256);
    expect(searchCatalog(expanded, 'EB01-009')).toHaveLength(3);
    expect(searchCatalog(expanded, 'EB01-009').map((printing) => [printing.setId, printing.sourceVariantId])).toEqual([['PRB-02', 'p1'], ['PRB-02', 'r1'], ['EB-01', undefined]]);
    expect(searchCatalog(expanded, 'P-029').filter((printing) => printing.sourceVariantId === 'r1').map((printing) => printing.setId)).toEqual(['PRB-01', 'ST-16']);
  });
});
