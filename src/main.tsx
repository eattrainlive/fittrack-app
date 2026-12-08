import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./pwa-manifest";
import { registerServiceWorker, startVersionGate } from "./sw-register";
import { hydrateBigStore, BIG_KEYS } from "./lib/bigStore";
import { logError } from "./lib/errorLog";

// Load the big caches (programmes, exercise library) from IndexedDB into memory
// BEFORE the app renders, so getPrograms()/getExercises() return real data on the
// first paint. Migrates any legacy localStorage copy in. Fire the usual sync event
// so pages re-read once hydration finishes (it's fast, but async).
const hydrateBig = hydrateBigStore(BIG_KEYS)
  .then((any) => {
    if (any) window.dispatchEvent(new Event("fittrack_synced"));
  })
  .catch(() => {});

// Catch uncaught client errors so they land in error_log (staff can see them).
// Some browser warnings are benign noise and not real errors — don't log them.
const IGNORED_ERRORS = [
  "ResizeObserver loop completed with undelivered notifications",
  "ResizeObserver loop limit exceeded",
];
const isIgnorableError = (msg: unknown) =>
  typeof msg === "string" && IGNORED_ERRORS.some((m) => msg.includes(m));

if (typeof window !== "undefined") {
  window.addEventListener("error", (e) => {
    if (isIgnorableError(e.message)) return;
    logError("window.error", "-", { message: e.message, code: "js" });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason = (e as any).reason;
    if (isIgnorableError(reason?.message ?? reason)) return;
    logError("unhandledrejection", "-", reason);
  });
}

// Machine QR redirects — run before React mounts so the site never flashes for a machine slug
const MACHINE_REDIRECTS: Record<string, string> = {
  "leg-press": "https://etlfittrack.netlify.app/machine/leg-press",
  "lying-leg-curl": "https://etlfittrack.netlify.app/machine/lying-leg-curl",
  "hack-squat": "https://etlfittrack.netlify.app/machine/hack-squat",
  "adductor-abductor":
    "https://etlfittrack.netlify.app/machine/adductor-abductor",
  "leg-extension": "https://etlfittrack.netlify.app/machine/leg-extension",
  "smith-machine": "https://etlfittrack.netlify.app/machine/smith-machine",
  "lat-pulldown": "https://etlfittrack.netlify.app/machine/lat-pulldown",
  "seated-cable-row":
    "https://etlfittrack.netlify.app/machine/seated-cable-row",
  "dual-arm-pulley": "https://etlfittrack.netlify.app/machine/dual-arm-pulley",
  "seated-row": "https://etlfittrack.netlify.app/machine/seated-row",
  "shoulder-press-machine":
    "https://etlfittrack.netlify.app/machine/shoulder-press-machine",
  "incline-plate-chest-press":
    "https://etlfittrack.netlify.app/machine/incline-plate-chest-press",
  "seated-chest-press":
    "https://etlfittrack.netlify.app/machine/seated-chest-press",
  "assisted-chin": "https://etlfittrack.netlify.app/machine/assisted-chin",
  "iso-chest-press": "https://etlfittrack.netlify.app/machine/iso-chest-press",
  "functional-trainer":
    "https://etlfittrack.netlify.app/machine/functional-trainer",
  "preacher-curl": "https://etlfittrack.netlify.app/machine/preacher-curl",
  "pec-rev-flye": "https://etlfittrack.netlify.app/machine/pec-rev-flye",
  "glute-drive": "https://etlfittrack.netlify.app/machine/glute-drive",
};

const _slug = window.location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
if (MACHINE_REDIRECTS[_slug]) {
  window.location.replace(MACHINE_REDIRECTS[_slug]);
} else {
  // Render after the big caches hydrate from IndexedDB so programmes/exercises are
  // present on first paint. hydrateBigStore always resolves (even if IndexedDB is
  // unavailable), so this can never hang the app.
  hydrateBig.finally(() => {
    createRoot(document.getElementById("root")!).render(<App />);
  });
  // Register the self-updating service worker (production only).
  registerServiceWorker();
  // Runtime version gate — auto-reload stale installed PWAs on next open/focus.
  startVersionGate();
}
