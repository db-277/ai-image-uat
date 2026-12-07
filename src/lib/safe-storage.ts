import type { StateStorage } from 'zustand/middleware';

/**
 * Quota-safe localStorage wrapper for Zustand persist.
 * Prevents large base64 payloads from throwing QuotaExceededError
 * and crashing UI flows after a successful generation.
 */
export const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(name) : null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(name, value);
      }
    } catch {
      // Ignore QuotaExceededError / private-browsing storage errors so in-memory state still updates
    }
  },
  removeItem: (name) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(name);
      }
    } catch {
      // Ignore storage errors
    }
  },
};

const IDB_NAME = 'atelier-storage';
const IDB_STORE = 'kv';

function openAtelierDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Large-capacity IndexedDB storage for catalog creation history (supports 100s of MB of renders),
 * with automatic migration from legacy localStorage entries and fallback when IndexedDB is unavailable.
 */
export const safeIndexedDBStorage: StateStorage = {
  getItem: async (name) => {
    const db = await openAtelierDb();
    if (!db) {
      return safeLocalStorage.getItem(name);
    }
    const idbValue = await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(name);
        req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (idbValue !== null) return idbValue;

    // Migrate any pre-existing localStorage entry seamlessly
    const legacy = safeLocalStorage.getItem(name);
    return typeof legacy === 'string' ? legacy : null;
  },
  setItem: async (name, value) => {
    const db = await openAtelierDb();
    if (!db) {
      safeLocalStorage.setItem(name, value);
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).put(value, name);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
  removeItem: async (name) => {
    safeLocalStorage.removeItem(name);
    const db = await openAtelierDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).delete(name);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
};
