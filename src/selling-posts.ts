import { searchCatalog } from './catalog';
import { displaySet, newId, positiveQuantity } from './model';
import { normalizeLanguage } from './language';
import type { Catalog, Printing } from './model';

export type SellingPostCard = {
  printingId: string;
  name: string;
  cardId: string;
  set: string;
  variant: string;
  quantity: number | string;
  language?: string;
  price: string;
};

export type SellingPostDraft = {
  title: string;
  cards: SellingPostCard[];
  payment: string;
  shipping: string;
  notes: string;
};

export type SavedSellingPost = {
  id: string;
  savedAt: string;
  title: string;
  text: string;
  draft: SellingPostDraft;
  template: string;
};

export type SellingPostTemplate = { id: string; name: string; template: string };
export type SellingPostData = { template: string; templates: SellingPostTemplate[]; selectedTemplateId: string; history: SavedSellingPost[] };

export const defaultSellingPostTemplate = '{{title}}\n\n{{#cards}}\n{{name}} ({{cardId}})\nSet: {{set}} | Variant: {{variant}}\nQuantity: {{quantity}}\nLanguage: {{language}}\nPrice: {{price}}\n{{/cards}}\n\nPayment: {{payment}}\nShipping: {{shipping}}\nNotes: {{notes}}';
export const defaultSellingPostTemplateId = 'default';
export const sellingPostTemplatePresets: SellingPostTemplate[] = [
  { id: 'preset:single-card', name: 'Single card', template: '{{title}}\n\n{{#cards}}\n{{name}} ({{cardId}})\nSet: {{set}} | Variant: {{variant}}\nQuantity: {{quantity}}\nLanguage: {{language}}\nPrice: {{price}}\n{{/cards}}\n\nPayment: {{payment}}\nShipping: {{shipping}}\nNotes: {{notes}}' },
  { id: 'preset:bundle', name: 'Bundle', template: '{{title}}\nBundle offer\n\n{{#cards}}\n{{name}} ({{cardId}}) — {{quantity}} available\nSet: {{set}} | Variant: {{variant}}\nLanguage: {{language}}\nPrice: {{price}}\n{{/cards}}\n\nPayment: {{payment}}\nShipping: {{shipping}}\nNotes: {{notes}}' },
];

const databaseName = 'tcg-selling-posts';
const databaseVersion = 2;
const settingsStore = 'settings';
const historyStore = 'history';
const templatesStore = 'templates';
const templateKey = 'default-template';
const selectionKey = 'selected-template';

export function emptySellingPost(): SellingPostDraft {
  return { title: '', cards: [], payment: '', shipping: '', notes: '' };
}

export function searchSellingPostCatalog(catalog: Catalog | undefined, query: string): Printing[] {
  return searchCatalog(catalog, query);
}

export function sellingPostCard(printing: Printing): SellingPostCard {
  return {
    printingId: printing.id,
    name: printing.name,
    cardId: printing.cardId || '',
    set: displaySet(printing) || '',
    variant: printing.variantLabel || (printing.sourceVariantId ? `Variant ${printing.sourceVariantId}` : ''),
    quantity: 1,
    price: '',
  };
}

export function sellingPostPrintingLabel(printing: Printing): string {
  const variant = printing.variantLabel || (printing.sourceVariantId ? `Variant ${printing.sourceVariantId}` : 'Variant unknown');
  return `${displaySet(printing) || 'Set unknown'} · ${variant}${printing.known ? '' : ' · Exact printing unknown'}`;
}

export function sellingPostLanguage(value?: string): string {
  const language = normalizeLanguage(value);
  return language === 'EN' ? 'English' : language === 'JP' ? 'Japanese' : language?.trim() || '';
}

export function selectSellingPostCard(draft: SellingPostDraft, printing: Printing): SellingPostDraft {
  if (draft.cards.some((card) => card.printingId === printing.id)) return draft;
  return { ...draft, cards: [...draft.cards, sellingPostCard(printing)] };
}

function clean(value: string): string {
  return value.trim();
}

function valueFor(values: Record<string, string>, name: string): string {
  const aliases: Record<string, string> = { id: 'cardId', card_id: 'cardId', cardid: 'cardId', card_name: 'name', cardname: 'name' };
  return values[aliases[name] || name] || '';
}

const fieldTokens = (text: string) => [...text.matchAll(/{{\s*([a-zA-Z_]+)\s*}}/g)];
const hasFieldValue = (text: string, values: Record<string, string>) => fieldTokens(text).some((token) => valueFor(values, token[1]));

function renderLine(line: string, values: Record<string, string>): string {
  const parts = line.split(/(\s+\|\s+|\s+·\s+|\s+\/\s+)/);
  if (parts.length > 1 && parts.some((part) => fieldTokens(part).length)) {
    const kept = parts.filter((part, index) => index % 2 === 0 && (part.trim() === '' || !fieldTokens(part).length || hasFieldValue(part, values)));
    if (kept.length !== (parts.length + 1) / 2) return kept.map((part) => renderLine(part, values)).join(' | ');
  }
  const conjunctions = line.split(/(\s+and\s+)/i);
  if (conjunctions.length > 1) {
    const chunks = [conjunctions[0]];
    let separator = '';
    for (let index = 1; index < conjunctions.length; index += 2) {
      const next = conjunctions[index + 1];
      if (fieldTokens(chunks[chunks.length - 1]).length && fieldTokens(next).length) {
        separator ||= conjunctions[index];
        chunks.push(next);
      } else chunks[chunks.length - 1] += conjunctions[index] + next;
    }
    if (chunks.length > 1) {
      const kept = chunks.filter((chunk) => hasFieldValue(chunk, values));
      if (kept.length !== chunks.length) return kept.map((chunk) => renderLine(chunk, values)).join(separator);
    }
  }
  if (fieldTokens(line).length && !hasFieldValue(line, values)) return '';
  return line.replace(/{{\s*([a-zA-Z_]+)\s*}}/g, (_token, name: string) => valueFor(values, name));
}

function renderText(template: string, values: Record<string, string>): string {
  return template.split(/\r\n?|\n/).map((line) => renderLine(line, values)).join('\n').trim();
}

function renderCards(template: string, cards: SellingPostCard[]): string {
  if (!cards.length) return '';
  return cards.map((card) => renderText(template, {
    name: clean(card.name) || 'Card name unknown',
    cardId: clean(card.cardId) || 'Card ID unknown',
    set: clean(card.set) || 'Set unknown',
    variant: clean(card.variant) || 'Variant unknown',
    quantity: String(card.quantity),
    language: sellingPostLanguage(card.language),
    price: clean(card.price),
  })).filter(Boolean).join('\n\n');
}

function validateSellingPostQuantities(cards: SellingPostCard[]): void {
  for (const card of cards) {
    if (!positiveQuantity(card.quantity)) throw new Error(`Quantity for ${card.name || 'this card'} must be a positive whole number.`);
  }
}

export function generateSellingPost(draft: SellingPostDraft, template = defaultSellingPostTemplate): string {
  if (!draft.cards.length) throw new Error('Select at least one card before generating a post.');
  validateTemplate(template);
  validateSellingPostQuantities(draft.cards);
  const values = { title: clean(draft.title), payment: clean(draft.payment), shipping: clean(draft.shipping), notes: clean(draft.notes) };
  const sections = template.split(/{{#cards}}([\s\S]*?){{\/cards}}/g);
  const rendered = sections.map((section, index) => index % 2 ? renderCards(section, draft.cards) : section.replace(/{{\s*cards\s*}}/g, () => renderCards('{{name}} ({{cardId}})\nSet: {{set}} | Variant: {{variant}}\nQuantity: {{quantity}}\nLanguage: {{language}}\nPrice: {{price}}', draft.cards))).join('');
  return rendered.split(/\r\n?|\n/).map((line) => renderLine(line, values)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function validateTemplate(template: string): void {
  if (!template.trim()) throw new Error('Enter a template before generating a post.');
  const tokens = [...template.matchAll(/{{\s*([^{}]+?)\s*}}/g)];
  let insideCards = false;
  for (const token of tokens) {
    if (token[1] === '#cards') {
      if (insideCards) throw new Error('The template cannot nest {{#cards}} sections.');
      insideCards = true;
    } else if (token[1] === '/cards') {
      if (!insideCards) throw new Error('The template must close each {{#cards}} section with {{/cards}}.');
      insideCards = false;
    }
  }
  if (insideCards) throw new Error('The template must close each {{#cards}} section with {{/cards}}.');
  const known = ['title', 'cards', 'name', 'cardId', 'card_id', 'cardid', 'id', 'card_name', 'cardname', 'set', 'variant', 'quantity', 'language', 'price', 'payment', 'shipping', 'notes', '#cards', '/cards'];
  const invalid = tokens.find((token) => !known.includes(token[1]));
  if (invalid) throw new Error(`Unknown template field: ${invalid[1]}. Use the listed fields.`);
}

export function createSellingPostRecord(draft: SellingPostDraft, text: string, template: string, now = new Date()): SavedSellingPost {
  if (!clean(text)) throw new Error('Generate or enter post text before saving history.');
  validateSellingPostQuantities(draft.cards);
  return {
    id: newId('selling-post'), savedAt: now.toISOString(), title: clean(draft.title),
    text, template, draft: { ...draft, cards: draft.cards.map((card) => ({ ...card })) },
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('IndexedDB is unavailable in this browser.')); return; }
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(settingsStore)) db.createObjectStore(settingsStore);
      if (!db.objectStoreNames.contains(historyStore)) db.createObjectStore(historyStore, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(templatesStore)) db.createObjectStore(templatesStore, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('Could not open selling-post storage.'));
    request.onblocked = () => reject(new Error('Selling-post storage is blocked. Close other tabs for this app and retry.'));
  });
}

type StorageRequest = Pick<IDBRequest<unknown>, 'result'>;

async function run(stores: string[], mode: IDBTransactionMode, action: (transaction: IDBTransaction, fail: (error: unknown) => void) => StorageRequest | StorageRequest[]): Promise<unknown[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, mode);
    let requests: StorageRequest[];
    let done = false;
    const fail = (error: unknown) => {
      if (done) return;
      done = true; db.close(); reject(error);
    };
    transaction.oncomplete = () => {
      if (done) return;
      done = true; db.close(); resolve(requests.map((request) => request.result));
    };
    transaction.onabort = () => fail(transaction.error || new Error('Selling-post storage transaction was aborted.'));
    transaction.onerror = () => fail(transaction.error || new Error('Selling-post storage transaction failed.'));
    try {
      const result = action(transaction, (error) => { transaction.abort(); fail(error); });
      requests = Array.isArray(result) ? result : [result];
    } catch (error) {
      transaction.abort(); fail(error);
    }
  });
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

function draftValid(value: unknown): value is SellingPostDraft {
  return record(value) && typeof value.title === 'string' && typeof value.payment === 'string' && typeof value.shipping === 'string' && typeof value.notes === 'string' && Array.isArray(value.cards) && value.cards.every((card: unknown) => record(card) && typeof card.printingId === 'string' && typeof card.name === 'string' && typeof card.cardId === 'string' && typeof card.set === 'string' && typeof card.variant === 'string' && (typeof card.quantity === 'string' || typeof card.quantity === 'number') && (card.language === undefined || typeof card.language === 'string') && typeof card.price === 'string');
}

function historyValid(value: unknown): value is SavedSellingPost {
  return record(value) && typeof value.id === 'string' && typeof value.savedAt === 'string' && Number.isFinite(Date.parse(value.savedAt)) && typeof value.title === 'string' && typeof value.text === 'string' && typeof value.template === 'string' && draftValid(value.draft);
}

function templateValid(value: unknown): value is SellingPostTemplate {
  return record(value) && typeof value.id === 'string' && !!value.id.trim() && typeof value.name === 'string' && !!value.name.trim() && typeof value.template === 'string';
}

function preset(id: string): boolean {
  return sellingPostTemplatePresets.some((template) => template.id === id);
}

export async function readSellingPostData(): Promise<SellingPostData> {
  const [template, selection, templates, history] = await run([settingsStore, templatesStore, historyStore], 'readonly', (transaction) => [transaction.objectStore(settingsStore).get(templateKey), transaction.objectStore(settingsStore).get(selectionKey), transaction.objectStore(templatesStore).getAll(), transaction.objectStore(historyStore).getAll()]);
  if (template !== undefined && typeof template !== 'string') throw new Error('The saved selling-post template is invalid. It was not overwritten.');
  if (selection !== undefined && (typeof selection !== 'string' || !selection)) throw new Error('The selected selling-post template is invalid. It was not overwritten.');
  if (!Array.isArray(templates) || !templates.every(templateValid)) throw new Error('Saved selling-post templates are invalid. They were not overwritten.');
  if (new Set(templates.map((item) => item.id)).size !== templates.length || new Set(templates.map((item) => item.name.trim().toLowerCase())).size !== templates.length || templates.some((item) => item.id === defaultSellingPostTemplateId || preset(item.id))) throw new Error('Saved selling-post templates contain duplicate or reserved identities. They were not overwritten.');
  if (selection !== undefined && selection !== defaultSellingPostTemplateId && !preset(selection as string) && !templates.some((item) => item.id === selection)) throw new Error('The selected selling-post template is missing. Saved templates were not overwritten.');
  if (!Array.isArray(history) || !history.every(historyValid)) throw new Error('Saved selling-post history is invalid. It was not overwritten.');
  return { template: template ?? defaultSellingPostTemplate, templates: templates.sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id)), selectedTemplateId: (selection as string | undefined) ?? defaultSellingPostTemplateId, history: history.sort((left, right) => right.savedAt.localeCompare(left.savedAt) || right.id.localeCompare(left.id)) };
}

export async function saveSellingPostTemplate(template: string): Promise<void> {
  validateTemplate(template);
  await run([settingsStore], 'readwrite', (transaction) => transaction.objectStore(settingsStore).put(template, templateKey));
}

export async function saveNamedSellingPostTemplate(input: { id?: string; name: string; template: string }): Promise<SellingPostTemplate> {
  const name = input.name.trim();
  if (!name) throw new Error('Enter a name for the template.');
  if (name.length > 80) throw new Error('Template names must be 80 characters or fewer.');
  validateTemplate(input.template);
  if (input.id === defaultSellingPostTemplateId || (input.id && preset(input.id))) throw new Error('Save a preset as a new named template.');
  const saved = { id: input.id || newId('selling-template'), name, template: input.template };
  await run([templatesStore, settingsStore], 'readwrite', (transaction, fail) => {
    const store = transaction.objectStore(templatesStore);
    const request = store.getAll();
    request.onsuccess = () => {
      if (!Array.isArray(request.result) || !request.result.every(templateValid)) { fail(new Error('Saved selling-post templates are invalid. They were not overwritten.')); return; }
      if (input.id && !request.result.some((item: SellingPostTemplate) => item.id === input.id)) { fail(new Error('This named template no longer exists. Save it as a new template instead.')); return; }
      if (request.result.some((item: SellingPostTemplate) => item.id !== saved.id && item.name.trim().toLowerCase() === name.toLowerCase())) { fail(new Error('A template with this name already exists. Choose a different name.')); return; }
      store.put(saved);
      transaction.objectStore(settingsStore).put(saved.id, selectionKey);
    };
    return request;
  });
  return saved;
}

export async function selectSellingPostTemplate(id: string): Promise<void> {
  if (!id) throw new Error('Select a selling-post template.');
  await run([templatesStore, settingsStore], 'readwrite', (transaction, fail) => {
    if (id === defaultSellingPostTemplateId || preset(id)) return transaction.objectStore(settingsStore).put(id, selectionKey);
    const request = transaction.objectStore(templatesStore).get(id);
    request.onsuccess = () => {
      if (!templateValid(request.result)) { fail(new Error('This named template no longer exists.')); return; }
      transaction.objectStore(settingsStore).put(id, selectionKey);
    };
    return request;
  });
}

export async function deleteNamedSellingPostTemplate(id: string): Promise<void> {
  if (!id || id === defaultSellingPostTemplateId || preset(id)) throw new Error('Only saved named templates can be deleted.');
  await run([templatesStore, settingsStore], 'readwrite', (transaction) => {
    const settings = transaction.objectStore(settingsStore);
    const selection = settings.get(selectionKey);
    const deletion = transaction.objectStore(templatesStore).delete(id);
    selection.onsuccess = () => {
      if (selection.result === id) settings.put(defaultSellingPostTemplateId, selectionKey);
    };
    return [selection, deletion];
  });
}

export async function saveSellingPost(post: SavedSellingPost): Promise<void> {
  if (!historyValid(post) || !post.text.trim()) throw new Error('This selling post cannot be saved: its data is invalid.');
  validateSellingPostQuantities(post.draft.cards);
  await run([historyStore], 'readwrite', (transaction) => transaction.objectStore(historyStore).add(post));
}

export async function deleteSellingPost(id: string): Promise<void> {
  await run([historyStore], 'readwrite', (transaction) => transaction.objectStore(historyStore).delete(id));
}

export function sellingPostError(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected selling-post storage error occurred.';
}

export async function copySellingPost(text: string): Promise<void> {
  if (!text.trim()) throw new Error('There is no post text to copy.');
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  if (typeof document.execCommand !== 'function') throw new Error('Clipboard access is unavailable. Select the post text and copy it manually.');
  const previous = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  try {
    field.focus();
    field.select();
    if (!document.execCommand('copy')) throw new Error('Clipboard access was denied. Select the post text and copy it manually.');
  } finally {
    field.remove();
    if (previous instanceof HTMLElement) previous.focus();
  }
}
