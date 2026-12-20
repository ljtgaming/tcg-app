import { gameId, imageFrom, optional, setData, unknownPrintingId } from './model';
import type { CardText, Catalog, Printing } from './model';

type RawRow = Record<string, string>;

const field = (row: RawRow, names: string[]): string | undefined =>
  names.map((name) => optional(row[name])).find((value) => value !== undefined);

function textField(row: RawRow, names: string[], explicitNone: RegExp): string | null | undefined {
  for (const name of names) {
    if (!Object.hasOwn(row, name)) continue;
    const value = row[name].trim();
    if (!value) continue;
    if (/^(?:-|none)$/i.test(value) || explicitNone.test(value)) return null;
    return value;
  }
  return undefined;
}

function sourceUrl(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch { return undefined; }
}

function cardText(row: RawRow): CardText | undefined {
  const classification = field(row, ['classification', 'cardtype', 'card type']);
  const japaneseName = field(row, ['japanesename', 'japanese name', 'nameja', 'name ja', 'namejp', 'name jp']);
  const colors = [...new Set([field(row, ['color1', 'color 1', 'color', 'colors']), field(row, ['color2', 'color 2'])].filter((value): value is string => Boolean(value)))];
  const cost = field(row, ['cost']);
  const life = field(row, ['life']);
  const power = field(row, ['power']);
  const counter = field(row, ['counter']);
  const effect = textField(row, ['effect', 'cardtext', 'card text', 'description', 'text'], /^(?:no effect|no card text)$/i);
  const trigger = textField(row, ['trigger'], /^no trigger$/i);
  const url = sourceUrl(field(row, ['url', 'sourceurl', 'source url']));
  const rawLanguage = field(row, ['textlanguage', 'text language', 'effectlanguage', 'effect language']);
  const language = rawLanguage ? (/^(en|english)$/i.test(rawLanguage) ? 'English' : /^(ja|japanese)$/i.test(rawLanguage) ? 'Japanese' : rawLanguage) : url && new URL(url).hostname === 'asia-en.onepiece-cardgame.com' ? 'English' : undefined;
  const data: CardText = {
    ...(classification && { classification }), ...(japaneseName && { japaneseName }), ...(colors.length && { colors }),
    ...(cost && { cost }), ...(life && { life }), ...(power && { power }), ...(counter && { counter }),
    ...(effect !== undefined && { effect }), ...(trigger !== undefined && { trigger }),
    ...(language && { language }), ...(url && { sourceUrl: url }),
  };
  return Object.keys(data).length ? data : undefined;
}

function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { cell += '"'; index++; }
        else { quoted = false; closed = true; }
      } else cell += char;
    } else if (char === ',') {
      row.push(cell); cell = ''; closed = false;
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = []; cell = ''; closed = false;
    } else if (char === '"') {
      if (cell || closed) throw new Error('Invalid CSV: unexpected quote.');
      quoted = true;
    } else {
      if (closed && char.trim()) throw new Error('Invalid CSV: unexpected text after a quote.');
      if (!closed) cell += char;
    }
  }
  if (quoted) throw new Error('Invalid CSV: an opening quote is not closed.');
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export function normalizeImage(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, 'https://asia-en.onepiece-cardgame.com/cardlist/');
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return value;
    url.search = '';
    url.hash = '';
    return url.href;
  } catch {
    return value;
  }
}

function variantFromId(id?: string): string | undefined {
  return id?.match(/_(p\d+|r\d+|[a-z]+\d*)$/i)?.[1] || undefined;
}

function toPrinting(row: RawRow): Printing | undefined {
  const cardId = field(row, ['cardid', 'card id', 'id']);
  const name = field(row, ['name', 'cardname', 'card name']);
  if (!cardId && !name) return undefined;
  const sourceVariantId = field(row, ['sourcevariantid', 'source variant id', 'variantid', 'variant id', 'printingid', 'printing id']) || variantFromId(cardId);
  const variantLabel = field(row, ['variant', 'variantlabel', 'variant label', 'printing', 'printinglabel']);
  const rawSet = field(row, ['cardset', 'set', 'setlabel', 'set label', 'setname', 'set name']);
  const rawImage = field(row, ['image', 'imageurl', 'image url', 'imagereference', 'image reference']);
  const parsedImage = imageFrom(rawImage, sourceVariantId);
  const image = normalizeImage(parsedImage);
  const sets = setData(rawSet, sourceVariantId, image);
  const setLabel = sets.label;
  const setId = field(row, ['setid', 'set id']) || sets.id;
  const imageReference = image || normalizeImage(imageFrom(sets.images.length === 1 ? sets.images[0] : JSON.stringify(sets.images), sourceVariantId));
  const baseCardId = cardId?.replace(/_(p\d+|r\d+)$/i, '') || cardId;
  const hasExplicitId = field(row, ['printingid', 'printing id', 'sourcevariantid', 'source variant id', 'variantid', 'variant id']);
  const known = Boolean(setId || setLabel) && !sets.ambiguous && Boolean(hasExplicitId || sourceVariantId || variantLabel || (cardId && !variantFromId(cardId) && !setLabel?.includes('|') && !setLabel?.includes(';')));
  const classified = Boolean(sourceVariantId || variantLabel || hasExplicitId);
  const idParts = [gameId, baseCardId || '', setId || setLabel || '', sourceVariantId || variantLabel || (classified ? '' : 'unclassified'), classified ? '' : imageReference || ''];
  const id = `catalog:${JSON.stringify(idParts)}`;
  const text = cardText(row);
  return {
    id, gameId, cardId: baseCardId, sourceCardId: cardId, name: name || cardId || 'Unnamed card',
    ...(text && { cardText: text }),
    setId, setLabel, ...(rawSet && rawSet !== setLabel ? { sourceSet: rawSet } : {}), sourceVariantId, variantLabel, imageReference, known, origin: 'catalog',
  };
}

export function parseCatalog(text: string, filename: string): Catalog {
  const rows = readCsv(text.replace(/^\uFEFF/, ''));
  if (rows.length < 2) throw new Error('The CSV must contain a header and at least one card.');
  const header = rows[0].map((value) => value.trim().toLowerCase());
  if (new Set(header).size !== header.length) throw new Error('The CSV contains duplicate column names.');
  if (!header.some((value) => ['cardid', 'card id', 'id', 'name', 'cardname', 'card name'].includes(value))) {
    throw new Error('The CSV must include a cardId or name column.');
  }
  const printings = new Map<string, Printing>();
  for (const [index, values] of rows.slice(1).entries()) {
    if (values.length !== header.length) throw new Error(`CSV row ${index + 2} has ${values.length} columns; expected ${header.length}.`);
    const raw = Object.fromEntries(header.map((key, i) => [key, values[i]]));
    const printing = toPrinting(raw);
    if (!printing) throw new Error(`CSV row ${index + 2} has neither a card ID nor a name.`);
    const existing = printings.get(printing.id);
    if (existing && JSON.stringify(existing) !== JSON.stringify(printing)) {
      throw new Error(`CSV row ${index + 2} conflicts with a previous printing.`);
    }
    printings.set(printing.id, printing);
  }
  const all = [...printings.values()];
  for (const printing of all) {
    if (printing.sourceVariantId || printing.variantLabel || !printing.cardId) continue;
    const similar = all.filter((other) => other.cardId === printing.cardId && (other.setId || other.setLabel) === (printing.setId || printing.setLabel) && !other.sourceVariantId && !other.variantLabel);
    if (similar.length > 1 && new Set(similar.map((other) => other.imageReference)).size > 1) printing.known = false;
  }
  return { printings: all.map((printing) => ({ ...printing, sourceFiles: [filename] })), updatedAt: new Date().toISOString(), sources: [filename] };
}

export function mergeCatalog(current: Catalog | undefined, incoming: Catalog): Catalog {
  const printings = new Map(current?.printings.map((printing) => [printing.id, printing]) || []);
  const incomingSets = new Set(incoming.printings.map((printing) => printing.setId || printing.setLabel).filter(Boolean));
  for (const [id, printing] of printings) {
    const set = printing.setId || printing.setLabel;
    if (set && incomingSets.size && !incomingSets.has(set)) continue;
    if (Boolean(set) !== Boolean(incomingSets.size)) continue;
    const sources = printing.sourceFiles?.filter((source) => !incoming.sources.includes(source));
    if (sources?.length === 0) printings.delete(id);
    else if (sources && sources.length !== printing.sourceFiles?.length) printings.set(id, { ...printing, sourceFiles: sources });
  }
  for (const printing of incoming.printings) {
    const existing = printings.get(printing.id);
    if (existing && existing.known !== printing.known) {
      throw new Error('The import conflicts with a previously saved printing identity.');
    }
    const sources = [...new Set([...(existing?.sourceFiles || []), ...(printing.sourceFiles || [])])];
    printings.set(printing.id, { ...printing, sourceFiles: sources });
  }
  return {
    printings: [...printings.values()], updatedAt: incoming.updatedAt,
    sources: [...new Set([...(current?.sources || []), ...incoming.sources])],
  };
}

export function searchCatalog(catalog: Catalog | undefined, query: string): Printing[] {
  const text = query.trim().toLowerCase();
  if (!text) return catalog?.printings || [];
  return (catalog?.printings || []).filter((printing) => {
    const id = printing.cardId?.toLowerCase();
    return id === text || printing.name.toLowerCase().includes(text) || id?.includes(text);
  });
}

export function unknownPrinting(printing: Printing): Printing {
  return { ...printing, id: unknownPrintingId(printing), known: false };
}
