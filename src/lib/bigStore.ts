/**
 * bigStore — synchronous-read, IndexedDB-persisted storage for LARGE values.
 *
 * Why this exists: Safari / iOS cap a web app's localStorage at ~5 MB per origin
 * (Chrome allows ~2x). The programme library and exercise library grew past that
 * ceiling, so on Safari the writes failed ("localStorage still full after
 * eviction") and the programmes came up empty — while Chrome, with its bigger cap,
 * kept working. IndexedDB has a far larger quota (hundreds of MB) on every browser
 * including Safari, so the big caches live here instead.
 *
 * The rest of the app reads these caches synchronously (getPrograms/getExercises),
 * so we keep a synchronous in-memory mirror (`mem`) that IndexedDB hydrates into on
 * startup and that every write updates immediately. Readers never wait. IndexedDB
 * persistence is best-effort and fire-and-forget; if it ever fails, the value still
 * lives in `mem` for the session (and the cloud sync repopulates on next load).
 */

const DB_NAME = "fittrack-big";
const STORE = "kv";
const DB_VERSION = 1;

// Synchronous in-memory mirror of the persisted values (key -> JSON string).
const mem: Record<string, string> = {};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbPut(key: string, value: string): void {
  openDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
    } catch {
      /* best-effort */
    }
  });
}

function idbDelete(key: string): void {
  openDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
    } catch {
      /* best-effort */
    }
  });
}

/**
 * Load the given keys from IndexedDB into the in-memory mirror. If a key isn't in
 * IndexedDB yet but a legacy localStorage copy exists (from before this migration),
 * adopt that value and move it into IndexedDB, freeing the localStorage slot.
 * Returns true if any value was hydrated (so the caller can prompt a UI re-read).
 */
export async function hydrateBigStore(keys: string[]): Promise<boolean> {
  let any = false;
  for (const key of keys) {
    let val = await idbGet(key);
    if (val == null) {
      // Migrate a legacy localStorage value, if present.
      let legacy: string | null = null;
      try {
        legacy = localStorage.getItem(key);
      } catch {
        /* ignore */
      }
      if (legacy != null) {
        val = legacy;
        idbPut(key, legacy);
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
      }
    }
    if (val != null) {
      mem[key] = val;
      any = true;
    }
  }
  return any;
}

/** Synchronous read: in-memory mirror first, then any legacy localStorage value. */
export function bigGet(key: string): string | null {
  if (key in mem) return mem[key];
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Write: update the in-memory mirror now, persist to IndexedDB in the background,
 *  and clear any legacy localStorage copy so it can never re-blow the 5 MB cap. */
export function bigSet(key: string, value: string): void {
  mem[key] = value;
  idbPut(key, value);
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Remove from mirror, IndexedDB and legacy localStorage (e.g. on user switch). */
export function bigRemove(key: string): void {
  delete mem[key];
  idbDelete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Keys managed by bigStore. */
export const BIG_KEYS = ["fittrack_programs", "fittrack_exercises"];
