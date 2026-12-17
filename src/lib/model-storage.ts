const DB_NAME = "myauto_models_db";
const STORE_NAME = "models";
const DB_VERSION = 1;

export const IDB_PREFIX = "idb://";

function openModelsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível neste navegador."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCustomModelBlob(
  key: string,
  blob: Blob
): Promise<string> {
  const db = await openModelsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put(blob, key);
    tx.oncomplete = () => {
      db.close();
      resolve(`${IDB_PREFIX}${key}`);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadCustomModelBlob(
  modelUrl: string
): Promise<Blob | null> {
  if (!modelUrl.startsWith(IDB_PREFIX)) return null;
  const key = modelUrl.slice(IDB_PREFIX.length);
  const db = await openModelsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as Blob | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteCustomModelBlob(
  modelUrl: string | null | undefined
): Promise<void> {
  if (!modelUrl || !modelUrl.startsWith(IDB_PREFIX)) return;
  const key = modelUrl.slice(IDB_PREFIX.length);
  try {
    const db = await openModelsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore cleanup errors
  }
}
