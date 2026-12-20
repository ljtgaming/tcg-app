import type { Catalog, InventoryRow } from './model';

const databaseName = 'tcg-inventory';
const databaseVersion = 1;
const inventoryStore = 'inventory';
const catalogStore = 'catalog';

type Store = typeof inventoryStore | typeof catalogStore;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('IndexedDB is unavailable in this browser.')); return; }
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(inventoryStore)) db.createObjectStore(inventoryStore, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(catalogStore)) db.createObjectStore(catalogStore);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local storage.'));
    request.onblocked = () => reject(new Error('Local storage upgrade is blocked. Close other tabs for this app and retry.'));
  });
}

async function run<T>(store: Store, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    let request: IDBRequest<T>;
    let result: T;
    transaction.oncomplete = () => { db.close(); resolve(result); };
    transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Local storage transaction was aborted.')); };
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Local storage transaction failed.')); };
    try {
      request = action(transaction.objectStore(store));
      request.onsuccess = () => { result = request.result; };
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
}

export function readInventory(): Promise<InventoryRow[]> {
  return run(inventoryStore, 'readonly', (store) => store.getAll()) as Promise<InventoryRow[]>;
}

export function saveInventory(rows: InventoryRow[]): Promise<void> {
  return run(inventoryStore, 'readwrite', (store) => {
    store.clear();
    for (const row of rows) store.put(row);
    return store.count();
  }).then(() => undefined);
}

export function readCatalog(): Promise<Catalog | undefined> {
  return run(catalogStore, 'readonly', (store) => store.get('current')) as Promise<Catalog | undefined>;
}

export function saveCatalog(catalog: Catalog): Promise<void> {
  return run(catalogStore, 'readwrite', (store) => store.put(catalog, 'current')).then(() => undefined);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected local storage error occurred.';
}
