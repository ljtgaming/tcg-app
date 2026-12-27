import type { CardText, InventoryRow, Printing } from './model';
import { matchingDetails, withoutLegacyCondition } from './model';

export const inventoryBackupVersion = 1;
export const inventoryBackupLastExportKey = 'tcg-inventory:last-export';

export type InventoryBackup = {
  version: typeof inventoryBackupVersion;
  exportedAt: string;
  rows: InventoryRow[];
};

export type InventoryRestoreMode = 'merge' | 'replace';
export type InventoryConflictChoice = 'keep-current' | 'use-imported' | 'edit-manually';
export type InventoryConflictResolution = { choice: InventoryConflictChoice; edited?: InventoryRow };
export type InventoryRestoreItem = {
  key: string;
  kind: 'added' | 'unchanged' | 'conflict' | 'removed';
  current?: InventoryRow;
  imported?: InventoryRow;
};
export type InventoryRestorePreview = {
  mode: InventoryRestoreMode;
  items: InventoryRestoreItem[];
  added: number;
  unchanged: number;
  conflicts: number;
  removed: number;
};

const rowKeys = ['id', 'printing', 'quantity', 'language', 'condition', 'finish', 'location', 'notes'];
const printingKeys = ['id', 'gameId', 'cardId', 'sourceCardId', 'name', 'cardText', 'setId', 'setLabel', 'sourceSet', 'sourceVariantId', 'variantLabel', 'imageReference', 'known', 'origin', 'sourceFiles', 'legacyIds'];
const cardTextKeys = ['classification', 'japaneseName', 'colors', 'cost', 'life', 'power', 'counter', 'effect', 'trigger', 'language', 'sourceUrl'];

function object(value: unknown, at: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${at} must be an object.`);
  return value as Record<string, unknown>;
}

function keys(value: Record<string, unknown>, allowed: string[], at: string): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new Error(`${at} contains an unsupported field "${key}".`);
  }
}

function requiredString(value: unknown, at: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${at} must be a non-empty string.`);
  return value;
}

function optionalString(value: unknown, at: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new Error(`${at} must be a string when supplied.`);
  return value;
}

function optionalText(value: unknown, at: string): string | null | undefined {
  if (value === null) return null;
  return optionalString(value, at);
}

function optionalStrings(value: unknown, at: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((entry) => typeof entry === 'string')) throw new Error(`${at} must be an array of strings.`);
  return [...value];
}

function legacyIds(value: unknown, at: string): string[] | undefined {
  const ids = optionalStrings(value, at);
  if (ids?.some((id) => !id.trim())) throw new Error(`${at} must contain only non-empty strings.`);
  return ids;
}

function timestamp(value: unknown, at: string): string {
  const text = requiredString(value, at);
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(text);
  if (!parts) throw new Error(`${at} must be a valid ISO timestamp.`);
  const [, year, month, day, hour, minute, second, zone] = parts;
  const numericYear = Number(year);
  const leap = numericYear % 4 === 0 && (numericYear % 100 !== 0 || numericYear % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1];
  const zoneParts = /^([+-])(\d{2}):(\d{2})$/.exec(zone);
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > days || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 || (zoneParts && (Number(zoneParts[2]) > 23 || Number(zoneParts[3]) > 59)) || !Number.isFinite(Date.parse(text))) throw new Error(`${at} must be a valid ISO timestamp.`);
  return text;
}

function readCardText(value: unknown, at: string): CardText | undefined {
  if (value === undefined) return undefined;
  const data = object(value, at);
  keys(data, cardTextKeys, at);
  return {
    classification: optionalString(data.classification, `${at}.classification`),
    japaneseName: optionalString(data.japaneseName, `${at}.japaneseName`),
    colors: optionalStrings(data.colors, `${at}.colors`),
    cost: optionalString(data.cost, `${at}.cost`),
    life: optionalString(data.life, `${at}.life`),
    power: optionalString(data.power, `${at}.power`),
    counter: optionalString(data.counter, `${at}.counter`),
    effect: optionalText(data.effect, `${at}.effect`),
    trigger: optionalText(data.trigger, `${at}.trigger`),
    language: optionalString(data.language, `${at}.language`),
    sourceUrl: optionalString(data.sourceUrl, `${at}.sourceUrl`),
  };
}

function readPrinting(value: unknown, at: string): Printing {
  const data = object(value, at);
  keys(data, printingKeys, at);
  if (typeof data.known !== 'boolean') throw new Error(`${at}.known must be true or false.`);
  if (data.origin !== 'catalog' && data.origin !== 'manual') throw new Error(`${at}.origin must be "catalog" or "manual".`);
  return {
    id: requiredString(data.id, `${at}.id`),
    gameId: requiredString(data.gameId, `${at}.gameId`),
    name: requiredString(data.name, `${at}.name`),
    known: data.known,
    origin: data.origin,
    cardId: optionalString(data.cardId, `${at}.cardId`),
    sourceCardId: optionalString(data.sourceCardId, `${at}.sourceCardId`),
    cardText: readCardText(data.cardText, `${at}.cardText`),
    setId: optionalString(data.setId, `${at}.setId`),
    setLabel: optionalString(data.setLabel, `${at}.setLabel`),
    sourceSet: optionalString(data.sourceSet, `${at}.sourceSet`),
    sourceVariantId: optionalString(data.sourceVariantId, `${at}.sourceVariantId`),
    variantLabel: optionalString(data.variantLabel, `${at}.variantLabel`),
    imageReference: optionalString(data.imageReference, `${at}.imageReference`),
    sourceFiles: optionalStrings(data.sourceFiles, `${at}.sourceFiles`),
    ...(data.legacyIds !== undefined && { legacyIds: legacyIds(data.legacyIds, `${at}.legacyIds`) }),
  };
}

function readRow(value: unknown, at: string): InventoryRow {
  const data = object(value, at);
  keys(data, rowKeys, at);
  if (typeof data.quantity !== 'number' || !Number.isSafeInteger(data.quantity) || data.quantity <= 0) throw new Error(`${at}.quantity must be a positive safe whole number.`);
  optionalString(data.condition, `${at}.condition`);
  return {
    id: requiredString(data.id, `${at}.id`),
    printing: readPrinting(data.printing, `${at}.printing`),
    quantity: data.quantity,
    language: optionalString(data.language, `${at}.language`),
    finish: optionalString(data.finish, `${at}.finish`),
    location: optionalString(data.location, `${at}.location`),
    notes: optionalString(data.notes, `${at}.notes`),
  };
}

export function validateInventoryRows(value: unknown): InventoryRow[] {
  if (!Array.isArray(value)) throw new Error('Backup rows must be an array.');
  const ids = new Set<string>();
  const identities = new Map<string, { gameId: string; origin: Printing['origin'] }>();
  return value.map((entry, index) => {
    const row = readRow(entry, `Row ${index + 1}`);
    if (ids.has(row.id)) throw new Error(`Row ${index + 1} duplicates inventory row ID "${row.id}".`);
    ids.add(row.id);
    const identity = identities.get(row.printing.id);
    if (identity && (identity.gameId !== row.printing.gameId || identity.origin !== row.printing.origin)) throw new Error(`Row ${index + 1} reuses printing ID "${row.printing.id}" for a different game or origin.`);
    identities.set(row.printing.id, { gameId: row.printing.gameId, origin: row.printing.origin });
    return row;
  });
}

export function parseInventoryBackup(text: string): InventoryBackup {
  let data: unknown;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('Invalid JSON. Choose an inventory backup JSON file and retry.'); }
  const backup = object(data, 'Backup');
  keys(backup, ['version', 'exportedAt', 'rows'], 'Backup');
  if (backup.version !== inventoryBackupVersion) throw new Error(`Unsupported inventory backup version. Expected version ${inventoryBackupVersion}.`);
  const exportedAt = timestamp(backup.exportedAt, 'Backup exportedAt');
  return { version: inventoryBackupVersion, exportedAt, rows: validateInventoryRows(backup.rows) };
}

export function createInventoryBackup(rows: InventoryRow[], exportedAt = new Date().toISOString()): InventoryBackup {
  return { version: inventoryBackupVersion, exportedAt: timestamp(exportedAt, 'Backup exportedAt'), rows: validateInventoryRows(rows.map(withoutLegacyCondition)) };
}

export function serializeInventoryBackup(rows: InventoryRow[], exportedAt = new Date().toISOString()): string {
  return JSON.stringify(createInventoryBackup(rows, exportedAt), null, 2);
}

function comparable(value: unknown): string {
  if (Array.isArray(value)) return JSON.stringify(value.map(comparable));
  if (value && typeof value === 'object') {
    return JSON.stringify(Object.entries(value).filter(([, entry]) => entry !== undefined).sort(([left], [right]) => left.localeCompare(right)).map(([key, entry]) => [key, comparable(entry)]));
  }
  return JSON.stringify(value) ?? '';
}

function equalRows(left: InventoryRow, right: InventoryRow): boolean {
  return comparable(left) === comparable(right);
}

export function previewInventoryRestore(current: InventoryRow[], imported: InventoryRow[], mode: InventoryRestoreMode = 'merge'): InventoryRestorePreview {
  const items: InventoryRestoreItem[] = [];
  const matched = new Set<string>();
  const currentById = new Map(current.map((row) => [row.id, row]));
  const importedIds = new Set(imported.map((row) => row.id));
  const pending: InventoryRow[] = [];
  for (const row of imported) {
    const existing = currentById.get(row.id);
    if (!existing) { pending.push(row); continue; }
    matched.add(existing.id);
    items.push({ key: row.id, kind: equalRows(existing, row) ? 'unchanged' : 'conflict', current: existing, imported: row });
  }
  for (const row of pending) {
    const existing = mode === 'merge' ? current.find((candidate) => !matched.has(candidate.id) && !importedIds.has(candidate.id) && candidate.printing.id === row.printing.id && matchingDetails(candidate, row)) : undefined;
    if (existing) {
      matched.add(existing.id);
      items.push({ key: row.id, kind: equalRows({ ...existing, id: row.id }, row) ? 'unchanged' : 'conflict', current: existing, imported: row });
    } else items.push({ key: row.id, kind: 'added', imported: row });
  }
  for (const row of current) {
    if (mode === 'replace' && !matched.has(row.id)) items.push({ key: row.id, kind: 'removed', current: row });
  }
  return {
    mode, items,
    added: items.filter((item) => item.kind === 'added').length,
    unchanged: items.filter((item) => item.kind === 'unchanged').length,
    conflicts: items.filter((item) => item.kind === 'conflict').length,
    removed: items.filter((item) => item.kind === 'removed').length,
  };
}

export function applyInventoryRestore(current: InventoryRow[], preview: InventoryRestorePreview, resolutions: Record<string, InventoryConflictResolution> = {}): InventoryRow[] {
  if (preview.mode === 'replace') return validateInventoryRows(preview.items.flatMap((item) => item.imported ? [item.imported] : []));
  const next = new Map(current.map((row) => [row.id, withoutLegacyCondition(row)]));
  for (const item of preview.items) {
    if (item.kind === 'added' && item.imported) next.set(item.imported.id, item.imported);
    if (item.kind !== 'conflict' || !item.current || !item.imported) continue;
    const resolution = resolutions[item.key] || { choice: 'keep-current' };
    if (resolution.choice === 'keep-current') continue;
    if (resolution.choice === 'use-imported') {
      if (item.current.id !== item.imported.id) next.delete(item.current.id);
      next.set(item.imported.id, item.imported);
    } else {
      if (!resolution.edited) throw new Error(`Enter manual changes for ${item.current.printing.name}.`);
      const edited = validateInventoryRows([resolution.edited])[0];
      if (edited.id !== item.current.id || edited.printing.id !== item.current.printing.id || edited.printing.gameId !== item.current.printing.gameId || edited.printing.origin !== item.current.printing.origin) throw new Error(`Manual edits for ${item.current.printing.name} must preserve the current row and printing identity.`);
      next.set(item.current.id, edited);
    }
  }
  return validateInventoryRows([...next.values()]);
}

export function readLastInventoryExport(storage?: Pick<Storage, 'getItem'>): string | undefined {
  try {
    const value = (storage ?? globalThis.localStorage).getItem(inventoryBackupLastExportKey);
    return value === null ? undefined : timestamp(value, 'Last export');
  } catch (error) {
    throw new Error(`Could not read the last export from browser storage. ${error instanceof Error ? error.message : 'Storage is unavailable.'}`);
  }
}

export function recordInventoryExport(exportedAt: string, storage?: Pick<Storage, 'setItem'>): void {
  try { (storage ?? globalThis.localStorage).setItem(inventoryBackupLastExportKey, timestamp(exportedAt, 'Last export')); }
  catch (error) { throw new Error(`Could not save the last export to browser storage. ${error instanceof Error ? error.message : 'Storage is unavailable.'}`); }
}

export function downloadInventoryBackup(rows: InventoryRow[], exportedAt = new Date().toISOString()): InventoryBackup {
  const backup = createInventoryBackup(rows, exportedAt);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `inventory-backup-${backup.exportedAt.slice(0, 10)}.json`;
  try { document.body.appendChild(link); link.click(); }
  finally { link.remove(); globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000); }
  return backup;
}

export function readInventoryBackupFile(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the backup file.'));
    reader.onerror = () => reject(reader.error || new Error('Could not read the backup file.'));
    reader.onabort = () => reject(new Error('Reading the backup file was interrupted.'));
    reader.readAsText(file);
  });
}
