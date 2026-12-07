import type { StateStorage } from 'zustand/middleware';

/**
 * Quota-safe localStorage wrapper for Zustand persist.
 * Prevents large base64 render/garment images from throwing QuotaExceededError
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
