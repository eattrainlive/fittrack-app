import { createClient } from "@supabase/supabase-js";
import { quotaSafeStorage } from "./safeStorage";

// Initialize the Supabase client
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://juvofqqtvakltlwqqhkn.supabase.co";
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dm9mcXF0dmFrbHRsd3FxaGtuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MDI2MzksImV4cCI6MjA5OTA3ODYzOX0.C_AcKvcPAJvq8oOC4CmfDIiYgNmtSp6XSAiK6iuBkTg";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // Quota-safe localStorage: on a full device the session write evicts
    // re-fetchable caches and retries, so auth never fails with
    // QuotaExceededError (which otherwise silently blocks login / stay-logged-in).
    // Still localStorage-backed, so the session survives app close/reopen.
    storage: quotaSafeStorage,
    storageKey: "fittrack-auth",
    // IMPORTANT: supabase-js defaults to a navigator.locks-based lock to
    // coordinate auth across tabs. On iOS Safari / installed PWAs that lock can
    // DEADLOCK — a held lock is never released, so signInWithPassword and token
    // refresh hang forever (the "Sign In spinner that never finishes"). We
    // replace it with a pass-through lock: no cross-tab coordination, but it can
    // never hang. Safe for this single-tab PWA usage.
    lock: async (_name: string, _acquireTimeout: number, fn: () => Promise<any>) => fn(),
  },
});
