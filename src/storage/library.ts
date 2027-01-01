import type { Drawing } from '../engine/document';
import { migrateDrawing } from './migration';

const store = 'bilder';
// Separate static hosting paths on the same origin have independent libraries.
const name = () => `mein-malatelier:${new URL('.', document.baseURI).pathname}`;
let pending: Promise<IDBDatabase> | undefined;

function open() {
  if (pending) return pending;
  pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name(), 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: 'id' });
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        pending = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Der Bildspeicher wird in einem anderen Fenster verwendet.'));
  }).catch((error: unknown) => {
    pending = undefined;
    throw error;
  });
  return pending;
}

async function transaction<T>(mode: IDBTransactionMode, operation: (objects: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = operation(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? request.error ?? new Error('Speicherung wurde abgebrochen.'));
    tx.onerror = () => reject(tx.error ?? request.error ?? new Error('Bildspeicher ist nicht verfügbar.'));
  });
}

export async function readLibrary() {
  const result = await transaction('readonly', objects => objects.getAll());
  const drawings: Drawing[] = [];
  let unreadable = 0;
  for (const record of result) {
    try { drawings.push(await migrateDrawing(record)); }
    catch { unreadable++; }
  }
  return { drawings: drawings.sort((a, b) => b.updated - a.updated), unreadable };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function enqueue<T>(operation: () => Promise<T>) {
  const write = writeQueue.then(operation);
  writeQueue = write.catch(() => undefined);
  return write;
}

export function storeDrawing(drawing: Drawing) {
  return enqueue(() => transaction('readwrite', objects => objects.put(drawing)));
}

export function deleteDrawing(id: string) {
  return enqueue(() => transaction('readwrite', objects => objects.delete(id)));
}
