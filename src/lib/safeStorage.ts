// Resilient localStorage writes. The app caches a lot locally (exercise library,
// recipes, photos, programmes…) and on devices with a small quota (Safari/iOS)
// that can fill up and make a critical write — like starting a workout — throw
// QuotaExceededError, crashing the screen. safeLocalSet frees space by evicting
// re-downloadable caches (they reload from Supabase) and retries, so the write
// still succeeds.

// Large, re-fetchable caches we can safely drop to make room, worst-first.
// NOTE: the exercise library (fittrack_exercises) and programmes
// (fittrack_programs) are deliberately NOT evictable — the workout UI needs them
// for names, videos and swaps; dropping them breaks the live workout screen.
const EVICTABLE = [
  "fittrack_history", // biggest offender; re-fetches from workout_history table
  "fittrack_member_photos", // server-backed cache (member_photos table + media bucket)
  "fittrack_recipes",
  "fittrack_education_videos",
  "fittrack_education_folders",
  "fittrack_habits_library",
  "fittrack_wows",
  "fittrack_scheduled_events",
];

const isQuotaError = (e: any) =>
  e &&
  (e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014);

/** setItem that frees space and retries on a quota error. Returns true if stored. */
export function safeLocalSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (!isQuotaError(e)) {
      console.warn("localStorage write failed", key, e);
      return false;
    }
    // Evict re-downloadable caches one at a time, retrying after each.
    for (const k of EVICTABLE) {
      if (k === key) continue;
      try {
        if (localStorage.getItem(k) == null) continue;
        localStorage.removeItem(k);
        localStorage.setItem(key, value);
        return true;
      } catch {
        /* still full — keep evicting */
      }
    }
    console.warn("localStorage still full after eviction", key);
    return false;
  }
}

/**
 * A Storage-shaped adapter for supabase-js auth. supabase-js writes the session
 * directly to window.localStorage; on a full device that setItem throws
 * QuotaExceededError and the member silently can't stay logged in / can't sign
 * in. Routing it through safeLocalSet means the session write EVICTS re-fetchable
 * caches (history, photos, recipes…) and retries, so auth always persists.
 */
export const quotaSafeStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    safeLocalSet(key, value);
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};
