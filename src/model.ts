export type CardText = {
  classification?: string;
  japaneseName?: string;
  colors?: string[];
  cost?: string;
  life?: string;
  power?: string;
  counter?: string;
  effect?: string | null;
  trigger?: string | null;
  language?: string;
  sourceUrl?: string;
};

export type Printing = {
  id: string;
  gameId: string;
  cardId?: string;
  sourceCardId?: string;
  name: string;
  cardText?: CardText;
  setId?: string;
  setLabel?: string;
  sourceSet?: string;
  sourceVariantId?: string;
  variantLabel?: string;
  imageReference?: string;
  known: boolean;
  origin: 'catalog' | 'manual';
  sourceFiles?: string[];
  legacyIds?: string[];
};

export type InventoryRow = {
  id: string;
  printing: Printing;
  quantity: number;
  language?: string;
  finish?: string;
  location?: string;
  notes?: string;
};

export type TrackedDetails = Pick<InventoryRow, 'language' | 'finish' | 'location' | 'notes'>;

export type Catalog = {
  printings: Printing[];
  updatedAt: string;
  sources: string[];
};

export const gameId = 'one-piece';

type SetEntry = { name?: string; imageUrl?: unknown; images?: unknown; id?: unknown; setId?: unknown };

function isStructured(value: string): boolean {
  const text = value.trimStart();
  return text.startsWith('[') || text.startsWith('{');
}

function structured(value: string): unknown {
  if (!isStructured(value)) return undefined;
  try { return JSON.parse(value); } catch { return undefined; }
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  return [];
}

function setEntries(value: unknown): SetEntry[] {
  if (typeof value === 'string') return [{ name: value }];
  if (Array.isArray(value)) return value.flatMap(setEntries);
  if (!value || typeof value !== 'object') return [];
  const entry = value as SetEntry;
  if ((typeof entry.name !== 'string' || !entry.name.trim()) && typeof entry.setId !== 'string' && typeof entry.id !== 'string') return [];
  return [entry];
}

function setIdFromLabel(label: string): string | undefined {
  return label.match(/\[([^\]]+)\]/)?.[1];
}

export function imageFrom(value: string | undefined, variant?: string): string | undefined {
  if (!value) return undefined;
  const data = structured(value);
  if (isStructured(value) && !data) return undefined;
  const candidates = data ? strings(data) : [value];
  if (variant) {
    const matching = candidates.find((item) => item.split(/[?#]/)[0].match(/_([^/]+?)(?:\.[^/.]+)?$/i)?.[1]?.toLowerCase() === variant.toLowerCase());
    if (matching) return matching;
  }
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function setData(value?: string, variant?: string, image?: string): { label?: string; id?: string; images: string[]; ambiguous?: boolean } {
  if (!value) return { images: [] };
  const data = structured(value);
  if (isStructured(value) && !data) return { images: [] };
  if (!data) return { label: value, id: setIdFromLabel(value), images: [] };
  const entries = setEntries(data);
  const entryImages = (entry: SetEntry) => strings(entry.imageUrl ?? entry.images);
  const matching = image && entries.find((entry) => entryImages(entry).some((item) => item === image || item.split(/[?#]/)[0] === image.split(/[?#]/)[0]));
  const byVariant = variant && entries.find((entry) => entryImages(entry).some((item) => imageFrom(item, variant)));
  const selected = matching || byVariant || (entries.length === 1 ? entries[0] : undefined);
  const chosen = selected ? [selected] : entries;
  const names = [...new Set(chosen.map((entry) => entry.name).filter((name): name is string => Boolean(name)))];
  const ids = [...new Set(chosen.map((entry) => (typeof entry.setId === 'string' && entry.setId) || (typeof entry.id === 'string' && entry.id) || (entry.name && setIdFromLabel(entry.name)) || undefined).filter((id): id is string => Boolean(id)))];
  const images = chosen.flatMap(entryImages);
  return { label: names.join(' / ') || undefined, id: ids.length === 1 ? ids[0] : undefined, images, ambiguous: names.length > 1 || (!variant && !image && images.length > 1) };
}

export function displaySet(printing: Printing): string | undefined {
  return setData(printing.setLabel, printing.sourceVariantId, printing.imageReference).label || printing.setId;
}

export function newId(prefix: string): string {
  return `${prefix}:${crypto.randomUUID()}`;
}

export function optional(value: string | undefined): string | undefined {
  const text = value?.trim();
  return text && text !== '-' ? text : undefined;
}

export function positiveQuantity(value: string | number): number | undefined {
  const text = String(value);
  if (!/^\d+$/.test(text)) return undefined;
  const number = Number(text);
  return Number.isSafeInteger(number) && number > 0 ? number : undefined;
}

export function matchingDetails(left: TrackedDetails, right: TrackedDetails): boolean {
  return (['language', 'finish', 'location', 'notes'] as const)
    .every((key) => (left[key] || '') === (right[key] || ''));
}

export function withoutLegacyCondition<T extends object>(row: T): T {
  const cleaned = { ...row };
  if ('condition' in cleaned) delete cleaned.condition;
  return cleaned;
}

export function samePrinting(left: Printing, right: Printing): boolean {
  return left.gameId === right.gameId && left.origin === right.origin
    && left.id.startsWith('unknown:') === right.id.startsWith('unknown:')
    && (left.id === right.id || Boolean(left.legacyIds?.includes(right.id) || right.legacyIds?.includes(left.id)));
}

export function addToInventory(rows: InventoryRow[], printing: Printing, quantity: number, details: TrackedDetails, existingId?: string, separate = false): InventoryRow[] {
  if (!positiveQuantity(quantity)) throw new Error('Quantity must be a positive whole number.');
  const matches = rows.filter((row) => samePrinting(row.printing, printing) && matchingDetails(row, details));
  if (existingId) {
    const existing = matches.find((row) => row.id === existingId);
    if (!existing) throw new Error('The selected inventory row no longer matches.');
    const sum = existing.quantity + quantity;
    if (!Number.isSafeInteger(sum)) throw new Error('The resulting quantity is too large.');
    return rows.map((row) => row.id === existingId ? { ...row, quantity: sum } : row);
  }
  if (matches.length && !separate) throw new Error('Choose whether to increase the existing row or create a separate row.');
  return [...rows, { id: newId('inventory'), printing, quantity, ...withoutLegacyCondition(details) }];
}

export function editInventoryRow(rows: InventoryRow[], id: string, quantity: number, details: TrackedDetails): InventoryRow[] {
  if (!positiveQuantity(quantity)) throw new Error('Quantity must be a positive whole number.');
  if (!rows.some((row) => row.id === id)) throw new Error('The selected inventory row no longer exists.');
  return rows.map((row) => row.id === id ? {
    ...withoutLegacyCondition(row), quantity,
    language: optional(details.language), finish: optional(details.finish),
    location: optional(details.location), notes: optional(details.notes),
  } : row);
}

export function changeInventoryQuantity(rows: InventoryRow[], id: string, delta: -1 | 1): InventoryRow[] {
  const row = rows.find((item) => item.id === id);
  if (!row) throw new Error('The selected inventory row no longer exists.');
  if (delta !== -1 && delta !== 1) throw new Error('Quantity can only change by one copy at a time.');
  if (delta === -1 && row.quantity === 1) throw new Error('Use Remove to delete the last copy.');
  const quantity = row.quantity + delta;
  if (!positiveQuantity(quantity)) throw new Error('The resulting quantity is too large.');
  return rows.map((item) => item.id === id ? { ...item, quantity } : item);
}

export function removeInventoryRow(rows: InventoryRow[], id: string): InventoryRow[] {
  if (!rows.some((row) => row.id === id)) throw new Error('The selected inventory row no longer exists.');
  return rows.filter((row) => row.id !== id);
}

export function ownedCount(rows: InventoryRow[], printingId: string): number {
  return rows.filter((row) => row.printing.id === printingId)
    .reduce((sum, row) => sum + row.quantity, 0);
}

export function unknownPrintingId(printing: Printing): string {
  const { gameId, cardId, setId, setLabel, sourceVariantId, variantLabel, imageReference } = printing;
  return `unknown:${JSON.stringify([gameId, cardId || '', setId || setLabel || '', sourceVariantId || variantLabel || '', imageReference || ''])}`;
}

export function printingInventory(rows: InventoryRow[], printing: Printing): InventoryRow[] {
  const unknownId = printing.origin === 'catalog' && !printing.id.startsWith('unknown:') ? unknownPrintingId(printing) : undefined;
  return rows.filter((row) => samePrinting(row.printing, printing) || (unknownId !== undefined && (row.printing.id === unknownId || Boolean(printing.legacyIds?.includes(row.printing.id) && row.printing.id.startsWith('unknown:')))));
}

export function relatedPrintings(catalog: Catalog | undefined, printing: Printing, includeSelected = false): Printing[] {
  if (printing.origin !== 'catalog' || !printing.cardId) return [];
  const cardId = printing.cardId.toLowerCase();
  return (catalog?.printings || []).filter((other) =>
    other.gameId === printing.gameId && other.cardId?.toLowerCase() === cardId && (includeSelected || !samePrinting(other, printing))
    && (printing.id.startsWith('unknown:') ? unknownPrintingId(other) !== printing.id && !other.legacyIds?.includes(printing.id) : true));
}

export function printingVariantLabel(printing: Printing): string | undefined {
  const explicit = printing.variantLabel || printing.sourceVariantId;
  if (explicit && /^(standard|base)$/i.test(explicit)) return 'Standard';
  if (printing.variantLabel) return printing.variantLabel;
  if (printing.sourceVariantId) return `Artwork ${printing.sourceVariantId}`;
  const explicitBase = (id: string) => id.startsWith('catalog:') && id.endsWith(',"base",""]');
  return printing.origin === 'catalog' && (explicitBase(printing.id) || printing.legacyIds?.some(explicitBase)) ? 'Standard' : undefined;
}

export function printingLabel(printing: Printing): string {
  const variant = printingVariantLabel(printing);
  if (!printing.known) return variant ? `Unknown printing · ${variant}` : 'Unknown printing';
  return variant || 'Artwork not specified';
}
