import { visibleSessionsForWeek, visibleCount, sessionVisible, validatePlansProgram } from "../src/lib/planGating.ts";

let pass = 0, fail = 0;
const eq = (name: string, got: any, want: any) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log(`  ok  ${name}`); }
  else { fail++; console.log(`FAIL  ${name}\n      got  ${g}\n      want ${w}`); };
};

// Stronger Block 3 — one week (10 sessions)
const wk = (week: number) => ([
  { week, day: 1,  name: "2-Day A",  plans: [2],   planOrder: 1 },
  { week, day: 2,  name: "2-Day B",  plans: [2],   planOrder: 2 },
  { week, day: 3,  name: "3-Day 1",  plans: [3],   planOrder: 1 },
  { week, day: 4,  name: "3-Day 2",  plans: [3],   planOrder: 2 },
  { week, day: 5,  name: "3-Day 3",  plans: [3],   planOrder: 3 },
  { week, day: 6,  name: "Day 1 – Lower A", plans: [4,5], planOrder: 1 },
  { week, day: 7,  name: "Day 2 – Upper A", plans: [4,5], planOrder: 2 },
  { week, day: 8,  name: "Day 3 – Lower B", plans: [4,5], planOrder: 3 },
  { week, day: 9,  name: "Day 4 – Upper B", plans: [4,5], planOrder: 4 },
  { week, day: 10, name: "Day 5 – Delts, Arms & Weak Points", plans: [5], planOrder: 5 },
]);
const block3 = { gatingMode: "plans", planStructure: { plans: { "2":2, "3":3, "4":4, "5":5 } }, workouts: [...wk(1),...wk(2),...wk(3),...wk(4)] };

const names = (prog:any, days:number, week=1) => visibleSessionsForWeek(prog, prog.workouts, week, days).map(s => s.displayName);

// Tests 2–5: plan-correct visibility + relabelling
eq("T2 2-day sees 2 sessions Day1,2", names(block3,2), ["Day 1","Day 2"]);
eq("T3 3-day sees 3 sessions Day1-3", names(block3,3), ["Day 1","Day 2","Day 3"]);
eq("T4 4-day sees Day1-4, not Day5", names(block3,4), ["Day 1 – Lower A","Day 2 – Upper A","Day 3 – Lower B","Day 4 – Upper B"]);
eq("T5 5-day sees Day1-5 incl Delts", names(block3,5), ["Day 1 – Lower A","Day 2 – Upper A","Day 3 – Lower B","Day 4 – Upper B","Day 5 – Delts, Arms & Weak Points"]);

// Test 6: completion denominator = visible count
eq("T6 3-day weekly visible count = 3", visibleCount(block3, block3.workouts, 1, 3), 3);

// Test 1: minDays programme unchanged (stacking + dayCounts)
const legacy = { workouts: [
  { week:1, day:1, name:"Day 1", minDays:2 },
  { week:1, day:2, name:"Day 2", minDays:3 },
  { week:1, day:3, name:"Day 3", minDays:4 },
  { week:1, day:4, name:"PPL swap", dayCounts:[2] },
]};
eq("T1a minDays 2-day sees minDays<=2 + dayCounts[2]", names(legacy,2), ["Day 1","PPL swap"]);
eq("T1b minDays 3-day stacks to 2 sessions (no dayCounts match)", names(legacy,3), ["Day 1","Day 2"]);
eq("T1c minDays 4-day stacks to 3", names(legacy,4), ["Day 1","Day 2","Day 3"]);

// Test 9: validation
eq("T9a valid Block3 passes", validatePlansProgram(block3), []);
const missingPlans = JSON.parse(JSON.stringify(block3)); delete missingPlans.workouts[0].plans;
eq("T9b missing plans rejected", validatePlansProgram(missingPlans).length > 0, true);
const badStruct = JSON.parse(JSON.stringify(block3)); badStruct.workouts[9].plans = [4,5]; // Delts now in plan4 → plan4 count=5
eq("T9c wrong per-plan count rejected", validatePlansProgram(badStruct).length > 0, true);
eq("T9d minDays programme skips validation", validatePlansProgram(legacy), []);

// Test 12: default gatingMode is minDays when absent
eq("T12 absent gatingMode => minDays path", sessionVisible({workouts:[]}, {minDays:2}, 2), true);

// Test 13: SAVE→RELOAD round-trip. Mirrors the real path that lost data —
// a programme is JSON-serialised into the `programs.workouts` jsonb column,
// read back, gatingMode re-derived the way Admin does, then loaded as a member
// on each plan. Every plan must see exactly what it saw before the round-trip.
const deriveGatingMode = (p: any) =>
  (p.workouts || []).some((w: any) => Array.isArray(w.plans) && w.plans.length) ? "plans" : "minDays";

const roundTrip = (prog: any) => {
  // what actually gets stored: workouts jsonb + the two programme-level columns
  const stored = JSON.parse(JSON.stringify({
    gatingMode: prog.gatingMode,
    planStructure: prog.planStructure ?? null,
    workouts: prog.workouts,
  }));
  // what the app rebuilds on reload (gatingMode defaults to minDays if column null)
  return {
    gatingMode: stored.gatingMode ?? deriveGatingMode(stored),
    planStructure: stored.planStructure ?? undefined,
    workouts: stored.workouts,
  };
};

const rtBlock3 = roundTrip(block3);
eq("T13a round-trip keeps gatingMode=plans", rtBlock3.gatingMode, "plans");
eq("T13b round-trip 2-day identical", names(rtBlock3, 2), names(block3, 2));
eq("T13c round-trip 3-day identical", names(rtBlock3, 3), names(block3, 3));
eq("T13d round-trip 4-day identical", names(rtBlock3, 4), names(block3, 4));
eq("T13e round-trip 5-day identical", names(rtBlock3, 5), names(block3, 5));
eq("T13f round-trip plans still valid", validatePlansProgram(rtBlock3), []);
// guard the exact regression: a session must NOT lose its plans tag through storage
eq("T13g every session keeps plans tag", rtBlock3.workouts.every((w:any)=>Array.isArray(w.plans)&&w.plans.length), true);

// Test 14: minDays programme round-trips byte-for-byte unchanged (Block 2 / Foundations)
const rtLegacy = roundTrip({ gatingMode: "minDays", workouts: legacy.workouts });
eq("T14a legacy stays minDays", rtLegacy.gatingMode, "minDays");
eq("T14b legacy 2-day identical", names(rtLegacy, 2), names(legacy, 2));
eq("T14c legacy 3-day identical", names(rtLegacy, 3), names(legacy, 3));
eq("T14d legacy 4-day identical", names(rtLegacy, 4), names(legacy, 4));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) throw new Error("tests failed");
