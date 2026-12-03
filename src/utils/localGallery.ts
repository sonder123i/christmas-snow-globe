import type { LocalPhoto } from '../types/gift';

const DB_NAME = 'magic-snow-globe';
const STORE_NAME = 'local-photos';
const DB_VERSION = 1;

interface StoredPhotoRecord {
  id: string;
  name: string;
  createdAt: number;
  blob: Blob;
}

function openGalleryDb(): Promise<IDBDatabase> {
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

export async function loadLocalPhotoBlobs(): Promise<
  Array<{ id: string; name: string; createdAt: number; blob: Blob }>
> {
  try {
    const db = await openGalleryDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        const rows = (req.result as StoredPhotoRecord[]) || [];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to read photos'));
      };
    });
  } catch {
    return [];
  }
}

export async function loadLocalPhotos(): Promise<LocalPhoto[]> {
  const rows = await loadLocalPhotoBlobs();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.createdAt,
    url: URL.createObjectURL(row.blob),
  }));
}

export async function saveLocalPhoto(file: File): Promise<LocalPhoto> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const record: StoredPhotoRecord = {
    id,
    name: file.name,
    createdAt: Date.now(),
    blob: file,
  };
  const db = await openGalleryDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save photo'));
    };
  });
  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    url: URL.createObjectURL(file),
  };
}

export async function deleteLocalPhoto(id: string): Promise<void> {
  const db = await openGalleryDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete photo'));
    };
  });
}
