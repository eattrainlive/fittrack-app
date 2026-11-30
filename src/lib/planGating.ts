// ─────────────────────────────────────────────────────────────────────────────
// Plan-gated session visibility.
//
// A programme declares how its sessions are gated with `gatingMode`:
//   "minDays" (default) — UNCHANGED legacy behaviour: a session with `dayCounts`
//        shows only to members on exactly those day counts; otherwise it shows to
//        anyone whose chosen days >= `minDays`. Every existing programme is this.
//   "plans" — a session carries `plans` (e.g. [4,5]) and `planOrder` (its 1-based
//        position within each plan). A member on N days sees ONLY sessions whose
//        `plans` includes N, ordered by `planOrder`, and renumbered Day 1..k for
//        their plan. Used by Stronger Block 3 (and future Stronger blocks).
//
// ALL session visibility/counting goes through this module so the two modes can
// never diverge across the app's several list sites.
// ─────────────────────────────────────────────────────────────────────────────

export type GatingMode = "minDays" | "plans";

// planStructure: { plans: { "2": 2, "3": 3, "4": 4, "5": 5 } }  (plan -> sessions/week)
export interface PlanStructure {
  plans: Record<string, number>;
}

export function gatingMode(program: any): GatingMode {
  return program?.gatingMode === "plans" ? "plans" : "minDays";
}

export function isPlansMode(program: any): boolean {
  return gatingMode(program) === "plans";
}

/** The legacy (minDays) name a session shows under. */
export function legacySessionName(w: any): string {
  const n = w?.name;
  if (n && !String(n).toLowerCase().startsWith("week ") && !String(n).toLowerCase().startsWith("day ")) {
    return n;
  }
  return `Day ${w?.day}`;
}

/** The "emphasis" subtitle part of a session name, e.g. "Quads & Chest emphasis".
 *  Only a dash SURROUNDED BY SPACES separates the emphasis ("Day 1 – Lower A"),
 *  so the hyphen inside names like "2-Day A" or "3-Day 1" is not mistaken for it. */
export function sessionEmphasis(w: any): string {
  const n = String(w?.name ?? "");
  const m = n.match(/\s[–—-]\s(.+)$/);
  return m ? m[1].trim() : "";
}

/** Is this one session visible to a member on `days`, under the programme's mode? */
export function sessionVisible(program: any, w: any, days: number): boolean {
  if (isPlansMode(program)) {
    return Array.isArray(w?.plans) && w.plans.includes(days);
  }
  // minDays mode — exactly as the app has always done it.
  return w?.dayCounts ? w.dayCounts.includes(days) : (!w?.minDays || w.minDays <= days);
}

export interface VisibleSession {
  w: any;
  i: number;          // original index in programme.workouts
  displayDay: number; // the number the member sees (Day N)
  displayName: string;
}

/**
 * Sessions of one week visible to a member on `days`, ordered and labelled.
 * - plans mode: filter by plans, order by planOrder, renumber Day 1..k, keep emphasis.
 * - minDays mode: filter by dayCounts/minDays, order by day, legacy labels (UNCHANGED).
 */
export function visibleSessionsForWeek(
  program: any,
  workouts: any[],
  week: number,
  days: number,
): VisibleSession[] {
  const inWeek = (workouts || [])
    .map((w: any, i: number) => ({ w, i }))
    .filter((x) => x.w.week === week && sessionVisible(program, x.w, days));

  if (isPlansMode(program)) {
    inWeek.sort((a, b) => (a.w.planOrder ?? 0) - (b.w.planOrder ?? 0));
    return inWeek.map((x, idx) => {
      const dayNo = idx + 1;
      const emphasis = sessionEmphasis(x.w);
      return {
        w: x.w,
        i: x.i,
        displayDay: dayNo,
        displayName: emphasis ? `Day ${dayNo} – ${emphasis}` : `Day ${dayNo}`,
      };
    });
  }

  inWeek.sort((a, b) => (a.w.day ?? 0) - (b.w.day ?? 0));
  return inWeek.map((x) => ({
    w: x.w,
    i: x.i,
    displayDay: x.w.day,
    displayName: legacySessionName(x.w),
  }));
}

/** How many sessions a member on `days` sees in a given week (for completion %). */
export function visibleCount(program: any, workouts: any[], week: number, days: number): number {
  return visibleSessionsForWeek(program, workouts, week, days).length;
}

// ── Import validation (plans mode only) ──────────────────────────────────────
// Returns [] when valid, otherwise a list of human-readable problems.
export function validatePlansProgram(program: any): string[] {
  if (!isPlansMode(program)) return []; // minDays programmes: no new validation.
  const errors: string[] = [];
  const struct = program?.planStructure?.plans;
  if (!struct || typeof struct !== "object" || !Object.keys(struct).length) {
    return ["planStructure.plans is required when gatingMode is 'plans'."];
  }
  const validPlans = new Set(Object.keys(struct).map((k) => Number(k)));
  const workouts: any[] = program?.workouts || [];
  const weeks = [...new Set(workouts.map((w) => w.week))].sort((a, b) => a - b);

  // per-session checks
  for (const w of workouts) {
    const label = w?.name || `week ${w?.week} day ${w?.day}`;
    if (!Array.isArray(w?.plans) || w.plans.length === 0) {
      errors.push(`Session "${label}": plans is missing or empty.`);
      continue;
    }
    for (const p of w.plans) {
      if (!validPlans.has(Number(p))) errors.push(`Session "${label}": plan ${p} is not in planStructure.`);
    }
    if (typeof w.planOrder !== "number") errors.push(`Session "${label}": planOrder must be a number.`);
  }

  // per-week, per-plan: count matches structure, planOrder unique & consecutive from 1
  const structByWeek: string[] = [];
  for (const wk of weeks) {
    const wkSessions = workouts.filter((w) => w.week === wk);
    const shape: string[] = [];
    for (const planStr of Object.keys(struct)) {
      const plan = Number(planStr);
      const expected = Number(struct[planStr]);
      const forPlan = wkSessions.filter((w) => Array.isArray(w.plans) && w.plans.includes(plan));
      if (forPlan.length !== expected) {
        errors.push(`Week ${wk}, plan ${plan}: has ${forPlan.length} session(s), expected ${expected}.`);
      }
      const orders = forPlan.map((w) => w.planOrder).sort((a, b) => a - b);
      const consecutive = orders.every((o, idx) => o === idx + 1);
      if (!consecutive) {
        errors.push(`Week ${wk}, plan ${plan}: planOrder must be unique and 1..${expected} (got ${orders.join(",") || "none"}).`);
      }
      shape.push(`${plan}:${expected}`);
    }
    structByWeek.push(shape.join("|"));
  }
  // all weeks same structure
  if (new Set(structByWeek).size > 1) {
    errors.push("All weeks must have the same plan structure.");
  }
  return errors;
}
