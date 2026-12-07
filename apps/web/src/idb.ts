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
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const get = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key)).catch(() => undefined);
export const put = (key: string, value: unknown) => run<IDBValidKey>('readwrite', (s) => s.put(value, key));
export const clearAll = () => run<undefined>('readwrite', (s) => s.clear());
