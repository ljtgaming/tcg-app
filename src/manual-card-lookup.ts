import { artworkReferences } from './catalog-groups';
import { displaySet, printingVariantLabel } from './model';
import type { Catalog, Printing } from './model';

export type ManualCardMatch = { key: string; name: string; cardId?: string; printings: Printing[] };
export type ManualCardOption = { key: string; label: string; value: string; printings: Printing[] };
export type ManualCardFields = { name: string; cardId: string; set: string; variant: string };

const normalized = (value: string) => value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]/g, '');
const text = (value?: string) => value?.trim() || '';
const ids = (printing: Printing) => [printing.cardId, printing.sourceCardId].filter((value): value is string => Boolean(value));

export function manualSetValue(printing: Printing): string { return displaySet(printing) || printing.setId || ''; }
export function manualVariantValue(printing: Printing): string { return printing.variantLabel || (printing.sourceVariantId && /^(standard|base)$/i.test(printing.sourceVariantId) ? 'Standard' : printing.sourceVariantId) || (printingVariantLabel(printing) === 'Standard' ? 'Standard' : ''); }
export function manualVariantLabel(printing: Printing): string { return manualVariantValue(printing) || 'Artwork not specified'; }

function cardKey(printing: Printing): string {
  return printing.cardId ? `id:${JSON.stringify([normalized(printing.cardId), normalized(printing.name)])}` : `name:${normalized(printing.name)}`;
}

function matches(printing: Printing, query: string, field: 'name' | 'cardId'): boolean {
  const value = normalized(query);
  if (!value) return false;
  if (field === 'name') return normalized(printing.name).includes(value) || Boolean(printing.cardText?.japaneseName && normalized(printing.cardText.japaneseName).includes(value)) || ids(printing).some((id) => normalized(id) === value);
  return ids(printing).some((id) => normalized(id).includes(value)) || normalized(printing.name).includes(value);
}

function exact(printing: Printing, query: string, field: 'name' | 'cardId'): boolean {
  const value = normalized(query);
  return Boolean(value) && (field === 'name'
    ? normalized(printing.name) === value || Boolean(printing.cardText?.japaneseName && normalized(printing.cardText.japaneseName) === value) || ids(printing).some((id) => normalized(id) === value)
    : ids(printing).some((id) => normalized(id) === value));
}

export function manualCardMatches(catalog: Catalog | undefined, query: string, field: 'name' | 'cardId'): ManualCardMatch[] {
  const printings = (catalog?.printings || []).filter((printing) => printing.origin === 'catalog' && matches(printing, query, field));
  const exactMatches = printings.filter((printing) => exact(printing, query, field));
  const candidates = exactMatches.length ? exactMatches : printings;
  const groups = new Map<string, ManualCardMatch>();
  for (const printing of candidates) {
    const key = cardKey(printing);
    const existing = groups.get(key);
    if (existing) { if (!existing.printings.some((item) => item.id === printing.id)) existing.printings.push(printing); }
    else groups.set(key, { key, name: printing.name, cardId: printing.cardId, printings: [printing] });
  }
  return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name) || (left.cardId || '').localeCompare(right.cardId || ''));
}

export function unambiguousManualCard(matches: ManualCardMatch[], field: 'name' | 'cardId'): ManualCardMatch | undefined {
  if (matches.length !== 1) return undefined;
  const match = matches[0];
  const values = new Set(match.printings.map((printing) => field === 'name' ? printing.cardId : printing.name).filter((value): value is string => Boolean(value)).map(normalized));
  if (field === 'name' && match.printings.some((printing) => !printing.cardId)) return undefined;
  return values.size === 1 ? match : undefined;
}

export function manualCardIdExists(catalog: Catalog | undefined, cardId: string): boolean {
  return Boolean(text(cardId)) && Boolean(catalog?.printings.some((printing) => printing.origin === 'catalog' && ids(printing).some((id) => normalized(id) === normalized(cardId))));
}

export function manualCardPrintings(catalog: Catalog | undefined, fields: Pick<ManualCardFields, 'name' | 'cardId'>): Printing[] {
  const list = (catalog?.printings || []).filter((printing) => printing.origin === 'catalog');
  if (text(fields.cardId)) {
    const byId = list.filter((printing) => ids(printing).some((id) => normalized(id) === normalized(fields.cardId)));
    if (byId.length) {
      if (!text(fields.name)) return new Set(byId.map((printing) => normalized(printing.name))).size > 1 ? [] : byId;
      const byName = byId.filter((printing) => exact(printing, fields.name, 'name'));
      return byName.length ? byName : byId.filter((printing) => matches(printing, fields.name, 'name'));
    }
  }
  if (text(fields.name)) {
    const byName = list.filter((printing) => exact(printing, fields.name, 'name'));
    return new Set(byName.map((printing) => printing.cardId ? normalized(printing.cardId) : printing.id)).size > 1 && !text(fields.cardId) ? [] : byName;
  }
  return [];
}

function setKey(printing: Printing): string {
  return printing.setId ? `set:${normalized(printing.setId)}` : manualSetValue(printing) ? `set:${normalized(manualSetValue(printing))}` : 'set:unknown';
}

function variantKey(printing: Printing): string {
  return `variant:${JSON.stringify([normalized(manualVariantValue(printing)), normalized(printing.sourceVariantId || ''), normalized(printing.sourceCardId || '')])}`;
}

function options(printings: Printing[], key: (printing: Printing) => string, label: (printing: Printing) => string, value: (printing: Printing) => string): ManualCardOption[] {
  const result = new Map<string, ManualCardOption>();
  for (const printing of printings) {
    const id = key(printing);
    const existing = result.get(id);
    if (existing) { if (!existing.printings.some((item) => item.id === printing.id)) existing.printings.push(printing); }
    else result.set(id, { key: id, label: label(printing), value: value(printing), printings: [printing] });
  }
  const duplicateLabels = new Map<string, number>();
  for (const option of result.values()) duplicateLabels.set(option.label, (duplicateLabels.get(option.label) || 0) + 1);
  for (const option of result.values()) {
    if ((duplicateLabels.get(option.label) || 0) < 2) continue;
    const printing = option.printings[0];
    const sameSourceVariant = [...result.values()].filter((other) => other.label === option.label && other.printings[0].sourceVariantId === printing.sourceVariantId).length > 1;
    const identity = option.key.startsWith('set:') ? printing.setId : (sameSourceVariant ? printing.sourceCardId : printing.sourceVariantId) || printing.sourceCardId;
    if (identity && identity !== option.label) option.label = `${option.label} (${identity})`;
  }
  return [...result.values()].sort((left, right) => left.label.localeCompare(right.label));
}

export function manualSetOptions(printings: Printing[]): ManualCardOption[] {
  return options(printings, setKey, (printing) => manualSetValue(printing) || 'Set unknown', manualSetValue);
}

export function manualVariantOptions(printings: Printing[], set?: string): ManualCardOption[] {
  const selected = text(set);
  const filtered = selected ? printings.filter((printing) => normalized(manualSetValue(printing)) === normalized(selected) || Boolean(printing.setId && normalized(printing.setId) === normalized(selected))) : printings;
  return options(filtered, variantKey, manualVariantLabel, manualVariantValue);
}

export function manualOptionFor(options: ManualCardOption[], value: string): ManualCardOption | undefined {
  if (!text(value)) return options.length === 1 ? options[0] : undefined;
  const normalizedValue = normalized(value);
  const matching = options.filter((option) => normalized(option.value) === normalizedValue);
  const labels = matching.length ? matching : options.filter((option) => normalized(option.label) === normalizedValue);
  return labels.length === 1 ? labels[0] : undefined;
}

function listedPrinting(printings: Printing[], fields: Pick<ManualCardFields, 'set' | 'variant'>): Printing | undefined {
  const sets = manualSetOptions(printings);
  const set = manualOptionFor(sets, fields.set);
  const pool = set ? set.printings : !text(fields.set) && sets.length === 1 ? sets[0].printings : [];
  const variants = manualVariantOptions(pool, fields.set);
  const variant = manualOptionFor(variants, fields.variant);
  const candidates = variant ? variant.printings : !text(fields.variant) && variants.length === 1 ? variants[0].printings : pool;
  if (text(fields.variant) && !variant) return undefined;
  if (text(fields.set) && !set) return undefined;
  if (candidates.length !== 1) return undefined;
  return candidates[0];
}

export function manualExactPrinting(printings: Printing[], fields: Pick<ManualCardFields, 'set' | 'variant'>): Printing | undefined {
  const printing = listedPrinting(printings, fields);
  return printing?.known ? printing : undefined;
}

export function manualListedPrinting(printings: Printing[], fields: Pick<ManualCardFields, 'set' | 'variant'>): Printing | undefined {
  return listedPrinting(printings, fields);
}

export function manualArtwork(printing: Printing): string | undefined {
  return artworkReferences(printing).find((reference) => /^https?:\/\//i.test(reference));
}
