import { mergeCatalog, parseCatalog } from './catalog';
import type { Catalog } from './model';

export const extensionRefreshAction = 'refresh';
export const extensionRefreshType = 'tcg-catalog-refresh';
export const extensionRefreshVersion = 1;
export const extensionCatalogSource = 'extension:one-piece.csv';
export const extensionRefreshTimeout = 300_000;

const storageKey = 'tcg:extension-id';
const idPattern = /^[a-p]{32}$/;

type Runtime = {
  lastError?: { message?: string };
  sendMessage?: (id: string, message: unknown, callback: (response?: unknown) => void) => void;
};

export type ExtensionRefreshOptions = {
  runtime?: Runtime;
  timeoutMs?: number;
};

export function readExtensionId(): string {
  try { return window.localStorage.getItem(storageKey) || ''; }
  catch { throw new Error('Could not read the saved extension ID from browser storage. You can enter it again.'); }
}

export function saveExtensionId(value: string): string {
  const id = validateExtensionId(value);
  try { window.localStorage.setItem(storageKey, id); }
  catch { throw new Error('Could not save the extension ID in this browser. CSV import is still available.'); }
  return id;
}

export function validateExtensionId(value: string): string {
  const id = value.trim().toLowerCase();
  if (!idPattern.test(id)) throw new Error('Enter the 32-letter Chrome extension ID (a–p), found on chrome://extensions.');
  return id;
}

function runtime(): Runtime | undefined {
  return (globalThis as typeof globalThis & { chrome?: { runtime?: Runtime } }).chrome?.runtime;
}

function failure(message: string): Error {
  return new Error(`${message} The previous catalog and inventory were not changed. CSV import is still available.`);
}

function responseData(value: unknown): { csv: string; seriesCount?: number; cardCount?: number } {
  if (!value || typeof value !== 'object') throw failure('The extension returned no valid response. Check its ID and reload the extension.');
  const data = value as Record<string, unknown>;
  if (data.type !== extensionRefreshType || data.version !== extensionRefreshVersion) throw failure('The extension returned an unsupported response. Update or reload the compatible scraper extension.');
  if (data.ok === false) {
    const error = data.error && typeof data.error === 'object' ? data.error as Record<string, unknown> : undefined;
    const message = typeof error?.message === 'string' && error.message.trim() ? error.message.trim() : 'The extension could not refresh the catalog.';
    throw failure(message);
  }
  if (data.ok !== true || typeof data.csv !== 'string' || !data.csv.trim()) throw failure('The extension returned an invalid or empty CSV response.');
  if (data.seriesCount !== undefined && (typeof data.seriesCount !== 'number' || !Number.isInteger(data.seriesCount) || data.seriesCount < 1)) throw failure('The extension returned an invalid series count.');
  if (data.cardCount !== undefined && (typeof data.cardCount !== 'number' || !Number.isInteger(data.cardCount) || data.cardCount < 1)) throw failure('The extension returned an invalid card count.');
  return { csv: data.csv, ...(typeof data.seriesCount === 'number' && { seriesCount: data.seriesCount }), ...(typeof data.cardCount === 'number' && { cardCount: data.cardCount }) };
}

export function requestExtensionCatalog(id: string, options: ExtensionRefreshOptions = {}): Promise<{ csv: string; seriesCount?: number; cardCount?: number }> {
  const extensionId = validateExtensionId(id);
  const api = options.runtime ?? runtime();
  if (!api?.sendMessage) return Promise.reject(failure('Chrome extension messaging is unavailable. Use desktop Chrome with the compatible scraper extension installed, or import a CSV.'));
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (error?: Error, value?: unknown) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) { reject(error); return; }
      try { resolve(responseData(value)); } catch (error) { reject(error); }
    };
    const timer = setTimeout(() => finish(failure('The extension timed out while refreshing. The official site may be slow; retry or import a CSV.')), options.timeoutMs ?? extensionRefreshTimeout);
    try {
      api.sendMessage!(extensionId, { type: extensionRefreshType, version: extensionRefreshVersion, action: extensionRefreshAction }, (response) => {
        if (done) return;
        const lastError = api.lastError?.message;
        if (lastError) { finish(failure(`The extension is unavailable or did not allow this app origin: ${lastError} Check the ID and that the compatible extension is enabled.`)); return; }
        finish(undefined, response);
      });
    } catch (error) {
      finish(failure(`Could not contact the extension: ${error instanceof Error ? error.message : String(error)}`));
    }
  });
}

export async function refreshCatalogFromExtension(catalog: Catalog | undefined, id: string, options: ExtensionRefreshOptions = {}): Promise<Catalog> {
  const response = await requestExtensionCatalog(id, options);
  try {
    const parsed = parseCatalog(response.csv, extensionCatalogSource);
    if (response.cardCount !== undefined && parsed.printings.length !== response.cardCount) throw new Error('The extension CSV card count does not match its response.');
    return mergeCatalog(catalog, parsed);
  } catch (error) {
    throw failure(error instanceof Error ? error.message : 'The extension returned invalid catalog data.');
  }
}
