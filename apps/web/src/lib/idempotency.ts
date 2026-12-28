const STORAGE_PREFIX = "tabitravel:idempotency:";

/**
 * Generates a RFC-4122 UUID v4 using Web Crypto when available.
 */
export function generateUuidV4(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const memoryStore = new Map<string, string>();

function readStore(key: string): string | null {
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      return window.sessionStorage.getItem(STORAGE_PREFIX + key);
    } catch {
      // Fallback to in-memory store in restricted contexts
    }
  }
  return memoryStore.get(key) ?? null;
}

function writeStore(key: string, value: string): void {
  memoryStore.set(key, value);
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(STORAGE_PREFIX + key, value);
    } catch {
      // Ignore storage quota errors
    }
  }
}

function deleteStore(key: string): void {
  memoryStore.delete(key);
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // Ignore
    }
  }
}

/**
 * Returns a stable Idempotency-Key for a checkout/booking intent.
 * Calling again with the same intentId returns the exact same key across retries.
 */
export function getOrCreateIdempotencyKey(intentId: string): string {
  const existing = readStore(intentId);
  if (existing) return existing;
  const fresh = generateUuidV4();
  writeStore(intentId, fresh);
  return fresh;
}

/**
 * Rotates the Idempotency-Key for an intent (e.g. when starting a new booking attempt).
 */
export function rotateIdempotencyKey(intentId: string): string {
  const fresh = generateUuidV4();
  writeStore(intentId, fresh);
  return fresh;
}

/**
 * Clears the persisted Idempotency-Key once an intent completes or is abandoned.
 */
export function clearIdempotencyKey(intentId: string): void {
  deleteStore(intentId);
}
