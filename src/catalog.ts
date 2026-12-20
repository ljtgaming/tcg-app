import { gameId, imageFrom, optional, samePrinting, setData, unknownPrintingId } from './model';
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

function printingId(cardId: string | undefined, set: string | undefined, variant: string | undefined, classified: boolean, image: string | undefined): string {
  return `catalog:${JSON.stringify([gameId, cardId || '', set || '', variant || (classified ? '' : 'unclassified'), classified ? '' : image || ''])}`;
}

function toPrinting(row: RawRow, expanded = false): Printing | undefined {
  const cardId = field(row, ['cardid', 'card id', 'id']);
  const name = field(row, ['name', 'cardname', 'card name']);
  if (!cardId && !name) return undefined;
  const explicitSourceId = field(row, ['sourcecardid', 'source card id']);
  const sourceVariantId = field(row, ['sourcevariantid', 'source variant id', 'variantid', 'variant id', 'printingid', 'printing id']) || variantFromId(cardId) || (expanded && !Object.hasOwn(row, 'sourcevariantid') ? variantFromId(explicitSourceId) : undefined);
  const variantLabel = field(row, ['variant', 'variantlabel', 'variant label', 'printing', 'printinglabel']);
  const rawSet = field(row, ['cardset', 'set', 'setlabel', 'set label', 'setname', 'set name']);
  const rawImage = field(row, ['image', 'imageurl', 'image url', 'imagereference', 'image reference']);
  const sourceCardId = explicitSourceId || cardId;
  const parsedImage = imageFrom(rawImage, sourceVariantId);
  const image = normalizeImage(parsedImage);
  const sets = setData(rawSet, sourceVariantId, image);
  const setLabel = sets.label;
  const setId = field(row, ['setid', 'set id']) || sets.id;
  const imageReference = image || normalizeImage(imageFrom(sets.images.length === 1 ? sets.images[0] : JSON.stringify(sets.images), sourceVariantId));
  const baseCardId = cardId?.replace(/_(p\d+|r\d+)$/i, '') || cardId;
  const hasExplicitId = field(row, ['printingid', 'printing id', 'sourcevariantid', 'source variant id', 'variantid', 'variant id']);
  const known = Boolean(setId || setLabel) && !sets.ambiguous && (Boolean(hasExplicitId || sourceVariantId || variantLabel || (cardId && !variantFromId(cardId) && !setLabel?.includes('|') && !setLabel?.includes(';'))) || (expanded && Boolean(sourceCardId)));
  const explicitBase = expanded && sourceCardId === baseCardId && !sourceVariantId && !variantLabel;
  const explicitIdentity = expanded && sourceCardId && sourceCardId !== baseCardId && !sourceVariantId && !variantLabel ? sourceCardId : undefined;
  const classified = Boolean(sourceVariantId || variantLabel || hasExplicitId);
  const id = explicitBase ? printingId(baseCardId, setId || setLabel, 'base', true, undefined)
    : explicitIdentity ? printingId(baseCardId, setId || setLabel, explicitIdentity, true, undefined)
    : printingId(baseCardId, setId || setLabel, sourceVariantId || variantLabel, classified, imageReference);
  const text = cardText(row);
  return {
    id, gameId, cardId: baseCardId, sourceCardId, name: name || cardId || 'Unnamed card',
    ...(text && { cardText: text }),
    setId, setLabel, ...(rawSet && rawSet !== setLabel ? { sourceSet: rawSet } : {}), sourceVariantId, variantLabel, imageReference, known, origin: 'catalog',
  };
}

type Variant = Record<string, unknown>;
type SetPart = Record<string, unknown>;

function object(value: unknown): Variant | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Variant : undefined;
}

function string(value: unknown): string | undefined {
  return typeof value === 'string' ? optional(value) : undefined;
}

function setParts(value: unknown): SetPart[] | undefined {
  if (!Array.isArray(value)) return undefined;
  if (!value.every((entry) => object(entry))) return undefined;
  return value as SetPart[];
}

function sourceValue(value: unknown): string | undefined {
  return typeof value === 'string' ? optional(value) : value !== undefined ? JSON.stringify(value) : undefined;
}

function variantSets(value: unknown): SetPart[] | undefined {
  const parts = setParts(value);
  if (!parts?.length) return parts;
  const name = (entry: SetPart) => string(entry.name);
  const images = (entry: SetPart) => entry.imageUrl ?? entry.images ?? entry.image;
  const first = name(parts[0]);
  const unfinished = first && ((first.startsWith('-') && !first.endsWith('-') && !first.includes('[')) || (first.includes(' -') && !first.endsWith('-') && !first.includes('[')) || (first.match(/\(/g)?.length || 0) > (first.match(/\)/g)?.length || 0));
  if (parts.length > 1 && unfinished && parts.slice(1).every((part) => name(part) && !string(part.setId) && !string(part.id) && (!Array.isArray(images(part)) || (images(part) as unknown[]).length === 0) && !string(images(part)))) {
    const names = parts.map(name).filter((part): part is string => Boolean(part));
    return [{ ...parts[0], name: names.join(', ') }];
  }
  return parts;
}

function variantRows(row: RawRow, rowNumber: number): { printings: Printing[]; top?: Printing } {
  const top = toPrinting(row);
  const raw = field(row, ['variants']);
  if (!raw) return { printings: top ? [top] : [] };
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new Error(`CSV row ${rowNumber} has invalid variants JSON.`); }
  if (!Array.isArray(data)) throw new Error(`CSV row ${rowNumber} variants must be an array.`);
  if (!data.length) return { printings: top ? [top] : [] };
  const parentId = field(row, ['cardid', 'card id', 'id']);
  const topSource = field(row, ['sourcecardid', 'source card id']);
  const printings: Printing[] = [];
  const identities = new Set<string>();
  for (const [index, value] of data.entries()) {
    const variant = object(value);
    const sourceCardId = string(variant?.sourceCardId ?? variant?.sourcecardid);
    const sourceVariantId = string(variant?.sourceVariantId ?? variant?.sourcevariantid ?? variant?.variantId ?? variant?.variantid);
    const variantLabel = string(variant?.variant ?? variant?.variantLabel);
    if (!variant || (!sourceCardId && !sourceVariantId && !variantLabel)) throw new Error(`CSV row ${rowNumber} variant ${index + 1} has no source printing identity.`);
    if (sourceCardId && parentId && sourceCardId !== parentId && !sourceCardId.startsWith(`${parentId}_`)) throw new Error(`CSV row ${rowNumber} variant ${index + 1} conflicts with the parent card ID.`);
    if (sourceCardId) identities.add(sourceCardId);
    const suppliedSets = variant.cardset ?? variant.set ?? variant.sets;
    const parts = suppliedSets !== undefined ? variantSets(suppliedSets) : undefined;
    if (suppliedSets !== undefined && typeof suppliedSets !== 'string' && !parts) throw new Error(`CSV row ${rowNumber} variant ${index + 1} has invalid set data.`);
    const variantSet = suppliedSets === undefined ? undefined : typeof suppliedSets === 'string' ? suppliedSets : parts;
    const rawSets = parts?.length ? JSON.stringify(suppliedSets) : undefined;
    const setOptions = Array.isArray(variantSet) ? (variantSet.length ? variantSet : [undefined]) : [variantSet];
    for (const set of setOptions) {
      const next: RawRow = { ...row };
      delete next.variants;
      if (sourceCardId) next.sourcecardid = sourceCardId;
      else delete next.sourcecardid;
      if (variant.sourceVariantId !== undefined || variant.sourcevariantid !== undefined || variant.variantId !== undefined || variant.variantid !== undefined) next.sourcevariantid = sourceVariantId || '';
      else delete next.sourcevariantid;
      if (variantLabel) next.variant = variantLabel;
      if (set !== undefined) next.cardset = typeof set === 'string' ? set : JSON.stringify([set]);
      else if (suppliedSets !== undefined) delete next.cardset;
      if (variant.setId !== undefined || variant.setid !== undefined) next.setid = string(variant.setId ?? variant.setid) || '';
      if (variant.image !== undefined || variant.imageUrl !== undefined || variant.imageReference !== undefined) next.image = sourceValue(variant.image ?? variant.imageUrl ?? variant.imageReference) || '';
      const printing = toPrinting(next, true);
      if (!printing) continue;
      if (rawSets) printing.sourceSet = rawSets;
      if (sourceCardId && sourceCardId === topSource && top && (setOptions.length === 1 || setOptions[0] === set)) {
        const legacyId = top.id;
        const legacyUnknown = unknownPrintingId(top);
        const flatId = printingId(printing.cardId, printing.setId || printing.setLabel, printing.sourceVariantId || printing.variantLabel, Boolean(printing.sourceVariantId || printing.variantLabel), printing.imageReference);
        const aliases = [...new Set([printing.id, legacyId, legacyUnknown, flatId, unknownPrintingId(printing)])];
        printing.id = legacyId;
        if (aliases.length) printing.legacyIds = aliases;
      } else if (sourceCardId === parentId && !sourceVariantId) {
        const flatId = printingId(printing.cardId, printing.setId || printing.setLabel, undefined, false, printing.imageReference);
        if (flatId !== printing.id) printing.legacyIds = [flatId];
      }
      printings.push(printing);
    }
  }
  if (top && topSource && !identities.has(topSource)) printings.unshift(top);
  return { printings, top };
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
    const { printings: expanded } = variantRows(raw, index + 2);
    if (!expanded.length) throw new Error(`CSV row ${index + 2} has neither a card ID nor a name.`);
    for (const printing of expanded) {
      const existing = printings.get(printing.id);
      if (existing && JSON.stringify(existing) !== JSON.stringify(printing)) {
        throw new Error(`CSV row ${index + 2} conflicts with a previous printing.`);
      }
      printings.set(printing.id, printing);
    }
  }
  const all = [...printings.values()];
  const unclassified = new Map<string, Printing[]>();
  for (const printing of all) {
    if (printing.sourceVariantId || printing.variantLabel || !printing.cardId) continue;
    const key = JSON.stringify([printing.cardId, printing.setId || printing.setLabel]);
    const similar = unclassified.get(key) || [];
    similar.push(printing);
    unclassified.set(key, similar);
  }
  for (const similar of unclassified.values()) {
    if (similar.length > 1 && new Set(similar.map((other) => other.imageReference)).size > 1) {
      for (const printing of similar) printing.known = false;
    }
  }
  return { printings: all.map((printing) => ({ ...printing, sourceFiles: [filename] })), updatedAt: new Date().toISOString(), sources: [filename] };
}

export function mergeCatalog(current: Catalog | undefined, incoming: Catalog): Catalog {
  const printings = new Map(current?.printings.map((printing) => [printing.id, printing]) || []);
  const incomingSets = new Set(incoming.printings.map((printing) => printing.setId || printing.setLabel).filter(Boolean));
  const matches = new Map<string, Printing>();
  const identities = new Map<string, Printing>();
  for (const printing of printings.values()) {
    identities.set(printing.id, printing);
    for (const alias of printing.legacyIds || []) if (!alias.startsWith('unknown:')) identities.set(alias, printing);
  }
  for (const printing of incoming.printings) {
    const existing = identities.get(printing.id) || (printing.legacyIds || []).map((alias) => !alias.startsWith('unknown:') ? identities.get(alias) : undefined).find((saved) => saved && samePrinting(saved, printing));
    if (existing) matches.set(printing.id, existing);
  }
  const matched = new Set([...matches.values()].map((printing) => printing.id));
  for (const [id, printing] of printings) {
    if (matched.has(id)) continue;
    const set = printing.setId || printing.setLabel;
    if (set && incomingSets.size && !incomingSets.has(set)) continue;
    if (Boolean(set) !== Boolean(incomingSets.size)) continue;
    const sources = printing.sourceFiles?.filter((source) => !incoming.sources.includes(source));
    if (sources?.length === 0) printings.delete(id);
    else if (sources && sources.length !== printing.sourceFiles?.length) printings.set(id, { ...printing, sourceFiles: sources });
  }
  for (const printing of incoming.printings) {
    const existing = matches.get(printing.id);
    if (existing && existing.known !== printing.known && !(existing.sourceFiles?.some((source) => printing.sourceFiles?.includes(source)) && printing.legacyIds?.includes(existing.id) && printing.sourceCardId && !existing.known && printing.known)) {
      throw new Error('The import conflicts with a previously saved printing identity.');
    }
    const sources = [...new Set([...(existing?.sourceFiles || []), ...(printing.sourceFiles || [])])];
    const legacyIds = [...new Set([...(existing?.legacyIds || []), ...(printing.legacyIds || []), printing.id, ...(existing ? [existing.id] : [])])].filter((id) => id !== (existing?.id || printing.id));
    const id = existing?.id || printing.id;
    printings.set(id, { ...printing, id, ...(legacyIds.length && { legacyIds }), sourceFiles: sources });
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
