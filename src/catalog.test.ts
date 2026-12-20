import { describe, expect, it } from 'vitest';
import { mergeCatalog, parseCatalog, searchCatalog, unknownPrinting } from './catalog';
import fixture from './fixtures/catalog.csv?raw';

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
});
