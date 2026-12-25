import { searchCatalog } from './catalog';
import { validateInventoryRows } from './inventory-backup';
import { displaySet, newId, positiveQuantity, printingInventory, printingLabel } from './model';
import type { Catalog, InventoryRow, Printing } from './model';

export type DeckCard = { printing: Printing; quantity: number };
export type Deck = { id: string; name: string; cards: DeckCard[]; updatedAt: string };
export type DeckExport = { version: 1; exportedAt: string; decks: Deck[] };
export type DeckConflictChoice = 'keep-current' | 'use-imported';
export type DeckImportItem = { id: string; kind: 'added' | 'unchanged' | 'conflict'; current?: Deck; imported?: Deck };
export type DeckImportPreview = { items: DeckImportItem[]; added: number; unchanged: number; conflicts: number };

const databaseName = 'tcg-decks';
const databaseVersion = 1;
const storeName = 'decks';

function object(value: unknown, at: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${at} must be an object.`);
  return value as Record<string, unknown>;
}

function fields(value: Record<string, unknown>, allowed: string[], at: string): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error(`${at} contains an unsupported field "${key}".`);
}

function text(value: unknown, at: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${at} must be a non-empty string.`);
  return value;
}

function timestamp(value: unknown, at: string): string {
  const result = text(value, at);
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(result);
  if (!match || !Number.isFinite(Date.parse(result))) throw new Error(`${at} must be a valid ISO timestamp.`);
  const [, year, month, day, hour, minute, second, zone] = match;
  const y = Number(year);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1];
  const offset = /^([+-])(\d{2}):(\d{2})$/.exec(zone);
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > days || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 || (offset && (Number(offset[2]) > 23 || Number(offset[3]) > 59))) throw new Error(`${at} must be a valid ISO timestamp.`);
  return result;
}

function printing(value: unknown, at: string): Printing {
  try { return validateInventoryRows([{ id: 'deck-printing', printing: value, quantity: 1 }])[0].printing; }
  catch (error) { throw new Error(error instanceof Error ? error.message.replace(/^Row 1(?:\.printing)?/, at) : `${at} is invalid.`); }
}

function quantity(value: unknown, at: string): number {
  if (typeof value !== 'number' || !positiveQuantity(value)) throw new Error(`${at} must be a positive safe whole number.`);
  return value;
}

function comparable(value: unknown): string {
  if (Array.isArray(value)) return JSON.stringify(value.map(comparable));
  if (value && typeof value === 'object') return JSON.stringify(Object.entries(value).filter(([, entry]) => entry !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, comparable(entry)]));
  return JSON.stringify(value) ?? '';
}

function readDeck(value: unknown, at: string): Deck {
  const data = object(value, at);
  fields(data, ['id', 'name', 'cards', 'updatedAt'], at);
  const id = text(data.id, `${at}.id`);
  const name = text(data.name, `${at}.name`).trim();
  if (!Array.isArray(data.cards)) throw new Error(`${at}.cards must be an array.`);
  const seen = new Set<string>();
  const cards = data.cards.map((entry: unknown, index) => {
    const position = `${at} card ${index + 1}`;
    const card = object(entry, position);
    fields(card, ['printing', 'quantity'], position);
    const selected = printing(card.printing, `${position} printing`);
    const identity = JSON.stringify([selected.gameId, selected.origin, selected.id]);
    if (seen.has(identity)) throw new Error(`${position} duplicates printing ID "${selected.id}".`);
    seen.add(identity);
    return { printing: selected, quantity: quantity(card.quantity, `${position} quantity`) };
  });
  return { id, name, cards, updatedAt: timestamp(data.updatedAt, `${at}.updatedAt`) };
}

export function validateDecks(value: unknown): Deck[] {
  if (!Array.isArray(value)) throw new Error('Decks must be an array.');
  const ids = new Set<string>();
  return value.map((entry, index) => {
    const deck = readDeck(entry, `Deck ${index + 1}`);
    if (ids.has(deck.id)) throw new Error(`Deck ${index + 1} duplicates deck ID "${deck.id}".`);
    ids.add(deck.id);
    return deck;
  });
}

export function createDeck(name: string, cards: { printing: Printing; quantity: number | string }[], id = newId('deck'), now = new Date().toISOString()): Deck {
  const parsed = cards.map((card) => ({ printing: card.printing, quantity: typeof card.quantity === 'string' ? (positiveQuantity(card.quantity) ?? card.quantity) : card.quantity }));
  return readDeck({ id, name, cards: parsed, updatedAt: now }, 'Deck');
}

export function addDeckCard(cards: DeckCard[], selected: Printing): DeckCard[] {
  if (cards.some((card) => card.printing.id === selected.id && card.printing.gameId === selected.gameId && card.printing.origin === selected.origin)) return cards;
  return [...cards, { printing: selected, quantity: 1 }];
}

export function editDeckCard(cards: DeckCard[], id: string, value: number | string): DeckCard[] {
  if (!cards.some((card) => card.printing.id === id)) throw new Error('The selected deck card no longer exists.');
  const next = positiveQuantity(value);
  if (!next) throw new Error('Card quantity must be a positive whole number.');
  return cards.map((card) => card.printing.id === id ? { ...card, quantity: next } : card);
}

export function removeDeckCard(cards: DeckCard[], id: string): DeckCard[] {
  return cards.filter((card) => card.printing.id !== id);
}

export function searchDeckCatalog(catalog: Catalog | undefined, query: string): Printing[] {
  return query.trim() ? searchCatalog(catalog, query) : [];
}

export function deckPrintingLabel(selected: Printing): string {
  return `${displaySet(selected) || 'Set unknown'} · ${printingLabel(selected)}${selected.known ? '' : ' · Exact printing unknown'}`;
}

function setIdentity(selected: Printing): string | undefined {
  if (selected.setId) return `id:${selected.setId.trim().toLowerCase()}`;
  const label = displaySet(selected)?.trim().toLowerCase();
  return label ? `label:${label}` : undefined;
}

function sameSet(left: Printing, right: Printing): boolean {
  const leftId = setIdentity(left);
  const rightId = setIdentity(right);
  if (leftId && rightId && leftId === rightId) return true;
  if (left.setId && right.setId) return false;
  const leftLabel = displaySet(left)?.trim().toLowerCase();
  return Boolean(leftLabel && leftLabel === displaySet(right)?.trim().toLowerCase());
}

export function deckOwnership(inventory: InventoryRow[], selected: Printing): { printing: number; base?: number } {
  const exact = printingInventory(inventory, selected).reduce((sum, row) => sum + row.quantity, 0);
  const set = setIdentity(selected);
  if (!selected.known || !selected.cardId || !set || selected.origin !== 'catalog') return { printing: exact };
  const cardId = selected.cardId.toLowerCase();
  const base = inventory.filter((row) => row.printing.origin === 'catalog' && row.printing.gameId === selected.gameId
    && row.printing.cardId?.toLowerCase() === cardId && sameSet(selected, row.printing))
    .reduce((sum, row) => sum + row.quantity, 0);
  return { printing: exact, base };
}

function sameContent(left: Deck, right: Deck): boolean {
  return left.name === right.name && comparable(left.cards) === comparable(right.cards);
}

export function previewDeckImport(current: Deck[], imported: Deck[]): DeckImportPreview {
  const existing = new Map(validateDecks(current).map((deck) => [deck.id, deck]));
  const items = validateDecks(imported).map((deck): DeckImportItem => {
    const previous = existing.get(deck.id);
    if (!previous) return { id: deck.id, kind: 'added', imported: deck };
    return { id: deck.id, kind: sameContent(previous, deck) ? 'unchanged' : 'conflict', current: previous, imported: deck };
  });
  return { items, added: items.filter((item) => item.kind === 'added').length, unchanged: items.filter((item) => item.kind === 'unchanged').length, conflicts: items.filter((item) => item.kind === 'conflict').length };
}

export function applyDeckImport(current: Deck[], preview: DeckImportPreview, resolutions: Record<string, DeckConflictChoice> = {}): Deck[] {
  const decks = new Map(validateDecks(current).map((deck) => [deck.id, deck]));
  for (const item of preview.items) {
    if (item.kind === 'added' && item.imported) {
      const latest = decks.get(item.id);
      if (latest && comparable(latest) !== comparable(item.imported)) throw new Error(`Deck "${item.imported.name}" changed since preview. Preview the file again.`);
      decks.set(item.id, item.imported);
    } else if (item.kind === 'unchanged' && item.current && item.imported) {
      const latest = decks.get(item.id);
      if (!latest || !sameContent(latest, item.current)) throw new Error(`Deck "${item.imported.name}" changed since preview. Preview the file again.`);
    } else if (item.kind === 'conflict' && item.current && item.imported) {
      const latest = decks.get(item.id);
      if (!latest || !sameContent(latest, item.current)) throw new Error(`Deck "${item.imported.name}" changed since preview. Preview the file again.`);
      const choice = resolutions[item.id];
      if (choice !== 'keep-current' && choice !== 'use-imported') throw new Error(`Choose how to resolve the conflict for "${item.imported.name}".`);
      if (choice === 'use-imported') decks.set(item.id, item.imported);
    }
  }
  return validateDecks([...decks.values()]);
}

export function parseDeckExport(text: string): DeckExport {
  let data: unknown;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('Invalid JSON. Choose a deck export JSON file and retry.'); }
  const value = object(data, 'Deck export');
  fields(value, ['version', 'exportedAt', 'decks'], 'Deck export');
  if (value.version !== 1) throw new Error('Unsupported deck export version. Expected version 1.');
  return { version: 1, exportedAt: timestamp(value.exportedAt, 'Deck export exportedAt'), decks: validateDecks(value.decks) };
}

export function serializeDeckExport(decks: Deck[], exportedAt = new Date().toISOString()): string {
  const data: DeckExport = { version: 1, exportedAt: timestamp(exportedAt, 'Deck export exportedAt'), decks: validateDecks(decks) };
  return JSON.stringify(data, null, 2);
}

export async function readDeckFile(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the deck file.'));
    reader.onerror = () => reject(reader.error || new Error('Could not read the deck file.'));
    reader.onabort = () => reject(new Error('Reading the deck file was interrupted.'));
    reader.readAsText(file);
  });
}

export function downloadDeckExport(decks: Deck[], exportedAt = new Date().toISOString()): void {
  const text = serializeDeckExport(decks, exportedAt);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = `decks-${exportedAt.slice(0, 10)}.json`;
  try { document.body.appendChild(link); link.click(); }
  finally { link.remove(); globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('IndexedDB is unavailable in this browser.')); return; }
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) request.result.createObjectStore(storeName, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open deck storage.'));
    request.onblocked = () => reject(new Error('Deck storage is blocked. Close other tabs for this app and retry.'));
  });
}

function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore, resolve: (value: T) => void, reject: (error: unknown) => void) => void): Promise<T> {
  return openDatabase().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    let done = false;
    let result: T;
    const fail = (error: unknown) => { if (done) return; done = true; db.close(); reject(error); };
    tx.oncomplete = () => { if (done) return; done = true; db.close(); resolve(result); };
    tx.onabort = () => fail(tx.error || new Error('Deck storage transaction was aborted.'));
    tx.onerror = () => fail(tx.error || new Error('Deck storage transaction failed.'));
    try { action(tx.objectStore(storeName), (value) => { result = value; }, (error) => { tx.abort(); fail(error); }); }
    catch (error) { tx.abort(); fail(error); }
  }));
}

export function readDecks(): Promise<Deck[]> {
  return transaction<Deck[]>('readonly', (store, resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => { try { resolve(validateDecks(request.result).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))); } catch (error) { reject(error); } };
  });
}

export function saveDeck(deck: Deck): Promise<void> {
  return transaction<void>('readwrite', (store, resolve) => { store.put(validateDecks([deck])[0]); resolve(undefined); });
}

export function deleteDeck(id: string): Promise<void> {
  return transaction<void>('readwrite', (store, resolve) => { store.delete(id); resolve(undefined); });
}

export function importDecks(preview: DeckImportPreview, resolutions: Record<string, DeckConflictChoice> = {}): Promise<Deck[]> {
  return transaction<Deck[]>('readwrite', (store, resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => {
      try {
        const current = validateDecks(request.result);
        const next = applyDeckImport(current, preview, resolutions);
        for (const deck of next) if (!current.some((item) => comparable(item) === comparable(deck))) store.put(deck);
        resolve(next.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)));
      } catch (error) { reject(error); }
    };
  });
}

export function deckError(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected deck storage error occurred.';
}
