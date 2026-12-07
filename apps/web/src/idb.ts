/** One small IndexedDB store for the visitor's files (photos, sheet, stickers). They stay in this browser. */

const DB = 'fsg';
const STORE = 'files';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      // done only once the transaction is committed: a write that merely "succeeded" can still be lost
      // if the page is closed or reloaded right after (seen with "Cancella tutto" + reload)
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
    });
  } finally {
    db.close();
  }
}

export const get = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key)).catch(() => undefined);
export const put = (key: string, value: unknown) => run<IDBValidKey>('readwrite', (s) => s.put(value, key));
export const clearAll = () => run<undefined>('readwrite', (s) => s.clear());
