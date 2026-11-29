/**
 * Zero-upload, cross-tab local File handoff between browser tools (e.g. /convert -> /imgcompress)
 * backed by IndexedDB so large 30 MB images transfer seamlessly across tabs with zero server traffic.
 */

const DB_NAME = 'ichenghub-tool-handoff';
const STORE_NAME = 'files';
const DB_VERSION = 1;
const TTL_MS = 10 * 60 * 1000; // 10 minutes

interface HandoffRecord {
  id: string;
  name: string;
  type: string;
  blob: Blob;
  createdAt: number;
}

function openHandoffDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveHandoffFile(file: File): Promise<string> {
  const db = await openHandoffDb();
  const id = `hf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = Date.now();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    // Opportunistically purge expired handoff entries
    const cursorReq = store.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor) return;
      const val = cursor.value as HandoffRecord;
      if (now - val.createdAt > TTL_MS) {
        cursor.delete();
      }
      cursor.continue();
    };

    const record: HandoffRecord = {
      id,
      name: file.name,
      type: file.type,
      blob: file,
      createdAt: now,
    };
    store.put(record);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to write handoff file'));
  });

  db.close();
  return id;
}

export async function consumeHandoffFile(id: string): Promise<File | null> {
  const db = await openHandoffDb();

  const record = await new Promise<HandoffRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const found = (getReq.result as HandoffRecord | undefined) ?? null;
      if (found) {
        store.delete(id);
      }
      resolve(found);
    };
    getReq.onerror = () => reject(getReq.error ?? new Error('Failed to read handoff file'));
  });

  db.close();

  if (!record) return null;
  return new File([record.blob], record.name, {
    type: record.type || record.blob.type,
  });
}
