# Builder import format — plan-gated programmes (Stronger, Performance, …)

Your programme-writing Claude prompt outputs the usual **draft** JSON that you paste into the
builder (AI Coach → Open in editor). To make a block save in **plans mode**, add two fields to
each session. Everything else is exactly as today.

Plans mode is **not stream-specific** — the builder detects it from the sessions and derives the
plan structure itself. It works for any stream (Stronger, Performance, …). A block whose sessions
have no `plans` tags imports in the old **minDays** (stacking) way, unchanged. So Foundations /
Fusion / Group PT keep working exactly as before unless you choose to tag them.

## What's new per session
- `plans`: the day-counts this session belongs to, e.g. `[4,5]`.
- `planOrder`: its 1-based position **within each plan** (1,2,3…).

Add nothing at programme level — the builder derives the plan structure from week 1.

## Rules the builder enforces (plans mode)
The save is rejected with a clear error unless, **in every week**:
- every session has a non-empty `plans` and a numeric `planOrder`;
- every `plans` value is one of the plans used in the block (e.g. 2, 3, 4, 5);
- within each plan, `planOrder` is unique and runs 1..n with no gaps;
- the per-plan session counts match week 1 — i.e. **all weeks share the same structure**.

Note: the counts are **whatever you author in week 1**, not a fixed rule. Plan 4 and plan 5 can
share the same sessions; a plan can have any number of sessions. Stronger happens to use 2/3/4/5,
but you're free to map Performance differently (see below).

## How members see it
Members never see "2-Day"/"3-Day" labels — their sessions are renumbered **Day 1…k** for their
chosen frequency. Anything after a spaced dash " – " in the name is kept as the emphasis subtitle
(so "Day 1 – Lower A" shows as **Day 1 – Lower A**; "2-Day A" shows as just **Day 1**). Put the
emphasis after a spaced dash.

---

## Template A — Stronger (current, 10 sessions/week)
| `day` (session name)                | `plans` | `planOrder` |
|-------------------------------------|---------|-------------|
| 2-Day A                             | [2]     | 1 |
| 2-Day B                             | [2]     | 2 |
| 3-Day 1                             | [3]     | 1 |
| 3-Day 2                             | [3]     | 2 |
| 3-Day 3                             | [3]     | 3 |
| Day 1 – Lower A                     | [4,5]   | 1 |
| Day 2 – Upper A                     | [4,5]   | 2 |
| Day 3 – Lower B                     | [4,5]   | 3 |
| Day 4 – Upper B                     | [4,5]   | 4 |
| Day 5 – Delts, Arms & Weak Points   | [5]     | 5 |

---

## Template B — Performance (plans-mode trial)
Performance is hybrid, so **every session blends strength + conditioning/engine work** (unlike
Stronger's pure strength split). Suggested structure below — adjust the emphases to your own
programming; only the shape (which plans, how many sessions, consecutive planOrder) has to stay
consistent across the 4 weeks.

| `day` (session name)                | `plans` | `planOrder` | emphasis |
|-------------------------------------|---------|-------------|----------|
| 2-Day A                             | [2]     | 1 | full-body strength + mixed-modal conditioning |
| 2-Day B                             | [2]     | 2 | full-body power + engine (intervals) |
| 3-Day 1                             | [3]     | 1 | lower-biased strength + conditioning |
| 3-Day 2                             | [3]     | 2 | upper-biased strength + engine |
| 3-Day 3                             | [3]     | 3 | full-body power + mixed-modal |
| Day 1 – Lower + Engine              | [4,5]   | 1 | lower strength, then Zone 2 / intervals |
| Day 2 – Upper + Conditioning        | [4,5]   | 2 | upper strength, then mixed-modal |
| Day 3 – Lower Power + Intervals     | [4,5]   | 3 | lower power/speed, then intervals |
| Day 4 – Upper + Engine              | [4,5]   | 4 | upper strength, then Zone 2 |
| Day 5 – Athletic / Mixed-Modal      | [5]     | 5 | full-body athletic + conditioning finisher |

This gives: plan 2 → 2 sessions, plan 3 → 3, plan 4 → 4, plan 5 → 5 (5-day picks up the extra
athletic day). If you'd rather 4 and 5 share the same four sessions and the 5th be optional, just
author it that way in week 1 — the validator follows your week-1 counts.

## Example — the week skeleton (Performance)
```json
{
  "name": "Performance – Block 1 (plans)",
  "stream": "Performance",
  "weeks": [
    { "week": 1, "days": [
      { "day": "2-Day A", "plans": [2], "planOrder": 1, "rows": [ ... ] },
      { "day": "2-Day B", "plans": [2], "planOrder": 2, "rows": [ ... ] },
      { "day": "3-Day 1", "plans": [3], "planOrder": 1, "rows": [ ... ] },
      { "day": "3-Day 2", "plans": [3], "planOrder": 2, "rows": [ ... ] },
      { "day": "3-Day 3", "plans": [3], "planOrder": 3, "rows": [ ... ] },
      { "day": "Day 1 – Lower + Engine",       "plans": [4,5], "planOrder": 1, "rows": [ ... ] },
      { "day": "Day 2 – Upper + Conditioning", "plans": [4,5], "planOrder": 2, "rows": [ ... ] },
      { "day": "Day 3 – Lower Power + Intervals","plans": [4,5], "planOrder": 3, "rows": [ ... ] },
      { "day": "Day 4 – Upper + Engine",       "plans": [4,5], "planOrder": 4, "rows": [ ... ] },
      { "day": "Day 5 – Athletic / Mixed-Modal","plans": [5],  "planOrder": 5, "rows": [ ... ] }
    ] }
    // weeks 2, 3, 4 — SAME 10-session structure, progressed
  ]
}
```

## Example — one session (shape unchanged except the two new fields)
```json
{
  "day": "Day 1 – Lower + Engine",
  "plans": [4, 5],
  "planOrder": 1,
  "rows": [
    { "isSection": true, "label": "Warm Up/Mobility", "sectionType": "Normal" },
    { "name": "<cardio-machine-id>", "blockType": "Cardio", "timeMins": 3 },
    { "isSection": true, "label": "Strength Blocks", "sectionType": "Normal" },
    { "name": "<back-squat-id>", "blockType": "Strength", "sets": 4, "reps": "5", "rest": "2:30" },
    { "isSection": true, "label": "Engine", "sectionType": "Normal" },
    { "name": "<row-erg-id>", "blockType": "Cardio", "timeMins": 20, "notes": "Zone 2, nasal-breathing pace" }
  ]
}
```

## Deploy note
The plans-mode machinery (visibility, relabelling, validation, builder detection) is already live
and stream-agnostic — nothing to deploy to make Performance plans-mode work via paste. The
**Generate** button still produces the old stacked layout for Performance; the plans-mode trial
goes through the **paste** builder (AI Coach → Open in editor). Once you're happy with the split,
we can wire the Generate button to produce it too.
