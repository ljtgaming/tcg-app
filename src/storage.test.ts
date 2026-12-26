import { describe, expect, it } from 'vitest';
import { readCatalog, readInventory, saveInventory } from './storage';

function openLegacy(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tcg-inventory', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('inventory', { keyPath: 'id' });
      request.result.createObjectStore('catalog');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

describe('inventory storage migration', () => {
  it('deletes legacy condition values without changing rows or catalog data', async () => {
    const db = await openLegacy();
    const printing = { id: 'manual:legacy', gameId: 'one-piece', name: 'Legacy card', known: false, origin: 'manual' as const };
    const row = { id: 'first', printing, quantity: 2, condition: 'Near Mint', notes: 'Keep' };
    const catalog = { printings: [], sources: ['legacy.csv'], updatedAt: '2026-12-21T00:00:00Z' };
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(['inventory', 'catalog'], 'readwrite');
      transaction.objectStore('inventory').put(row);
      transaction.objectStore('catalog').put(catalog, 'current');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
    expect(await readInventory()).toEqual([{ id: 'first', printing, quantity: 2, notes: 'Keep' }]);
    expect(await readCatalog()).toEqual(catalog);
    await saveInventory([{ ...row, quantity: 3 }]);
    expect(await readInventory()).toEqual([{ id: 'first', printing, quantity: 3, notes: 'Keep' }]);
  });
});
