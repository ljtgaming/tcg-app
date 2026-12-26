import { displaySet, imageFrom, setData } from './model';
import type { InventoryRow, Printing } from './model';

export type CatalogGroup = { key: string; printing: Printing; printings: Printing[] };
export type DetailPrintingGroup = { key: string; label: string; printings: Printing[] };
export type InventoryGroup = { key: string; printing: Printing; rows: InventoryRow[] };

export function catalogGroupKey(printing: Printing): string {
  if (!printing.cardId || printing.origin !== 'catalog') return `printing:${printing.id}`;
  const set = printing.setId || displaySet(printing);
  return `group:${JSON.stringify([printing.gameId, printing.cardId.toLowerCase(), set?.toLowerCase() || ''])}`;
}

function representative(printing: Printing): number {
  if (printing.sourceVariantId === 'base' || printing.sourceCardId === printing.cardId && !printing.sourceVariantId && !printing.variantLabel) return 0;
  if (!printing.sourceVariantId && !printing.variantLabel) return 1;
  return 2;
}

export function groupCatalog(printings: Printing[]): CatalogGroup[] {
  const groups = new Map<string, CatalogGroup>();
  for (const printing of printings) {
    const key = catalogGroupKey(printing);
    const group = groups.get(key);
    if (group) group.printings.push(printing);
    else groups.set(key, { key, printing, printings: [printing] });
  }
  return [...groups.values()].map((group) => {
    const sorted = [...group.printings].sort((left, right) => representative(left) - representative(right));
    return { ...group, printing: sorted[0], printings: sorted };
  });
}

export function galleryPrintings(printing: Printing, catalog: Printing[]): Printing[] {
  const key = catalogGroupKey(printing);
  return catalog.filter((other) => catalogGroupKey(other) === key);
}

export function inventoryGroupKey(row: InventoryRow): string {
  const printing = row.printing;
  if (printing.origin !== 'catalog' || !printing.known || printing.id.startsWith('unknown:') || !printing.cardId?.trim()) return `inventory-row:${row.id}`;
  return `inventory-card:${JSON.stringify([printing.gameId, printing.cardId.trim().toLowerCase()])}`;
}

export function groupInventory(rows: InventoryRow[]): InventoryGroup[] {
  const groups = new Map<string, InventoryGroup>();
  for (const row of rows) {
    const key = inventoryGroupKey(row);
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, printing: row.printing, rows: [row] });
  }
  return [...groups.values()];
}

export function detailPrintingGroups(printing: Printing, related: Printing[]): DetailPrintingGroup[] {
  if (printing.origin !== 'catalog') return [];
  const groups = new Map<string, DetailPrintingGroup>();
  for (const item of [...related, printing]) {
    const label = displaySet(item) || 'Set unknown';
    const key = item.setId || label;
    const group = groups.get(key);
    if (group) {
      if (!group.printings.some((other) => other.id === item.id)) group.printings.push(item);
    } else groups.set(key, { key, label, printings: [item] });
  }
  return [...groups.values()].map((group) => ({ ...group, printings: [...group.printings].sort((left, right) => {
    const variant = (item: Printing) => item.sourceVariantId && item.sourceVariantId !== '-' ? item.sourceVariantId : item.variantLabel || '';
    return variant(left).localeCompare(variant(right), undefined, { numeric: true });
  }) }));
}

export function artworkReferences(printing: Printing): string[] {
  const references: string[] = [];
  const add = (value: string | undefined) => {
    if (!value) return;
    if (value.trim().startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed)) for (const entry of parsed) if (typeof entry === 'string') add(entry);
      } catch { return; }
    } else if (!value.trim().startsWith('{')) references.push(value);
  };
  add(printing.imageReference);
  for (const value of setData(printing.sourceSet || printing.setLabel, printing.sourceVariantId, imageFrom(printing.imageReference, printing.sourceVariantId)).images) add(value);
  return [...new Set(references)];
}
