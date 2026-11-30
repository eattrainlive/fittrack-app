# Builder import format — plan-gated Stronger programmes

Your programme-writing Claude prompt should output the usual **draft** JSON that you feed
into the builder (AI Coach → Open in editor). For a **Stronger** block, add two fields to each
session so the builder saves it in plans mode. Everything else is exactly as today.

## What's new per session
- `plans`: the day-counts this session belongs to, e.g. `[4,5]`.
- `planOrder`: its 1-based position **within each plan** (1,2,3…).

Add nothing at programme level — the builder detects plans mode from the sessions and derives
the plan structure itself. Other streams (Foundations, Fusion, Performance, Group PT) omit `plans`
and import exactly as before.

## The Stronger structure (every week, 10 sessions)
| `day` (session name)                       | `plans` | `planOrder` |
|--------------------------------------------|---------|-------------|
| 2-Day A                                    | [2]     | 1 |
| 2-Day B                                    | [2]     | 2 |
| 3-Day 1                                    | [3]     | 1 |
| 3-Day 2                                    | [3]     | 2 |
| 3-Day 3                                    | [3]     | 3 |
| Day 1 – Lower A                            | [4,5]   | 1 |
| Day 2 – Upper A                            | [4,5]   | 2 |
| Day 3 – Lower B                            | [4,5]   | 3 |
| Day 4 – Upper B                            | [4,5]   | 4 |
| Day 5 – Delts, Arms & Weak Points          | [5]     | 5 |

Naming: members never see "2-Day"/"3-Day" labels — they see their sessions renumbered **Day 1…k**.
Anything after an " – " in the name is kept as the emphasis subtitle (so "Day 1 – Lower A" shows as
**Day 1 – Lower A**; "2-Day A" shows as just **Day 1**). Put the emphasis after a spaced dash.

## Validation the builder enforces (plans mode)
The save is rejected with a clear error unless, **in every week**:
- every session has a non-empty `plans` and a numeric `planOrder`;
- every `plans` value is one of the plans in the structure (2,3,4,5);
- within each plan, `planOrder` is unique and runs 1..n with no gaps;
- the session counts per plan are **2 / 3 / 4 / 5** (plan 2 → 2 sessions, plan 3 → 3, plan 4 → 4, plan 5 → 5);
- all weeks share the same structure.

## Example — one session (shape unchanged except the two new fields)
```json
{
  "day": "Day 1 – Lower A",
  "plans": [4, 5],
  "planOrder": 1,
  "rows": [
    { "isSection": true,  "label": "Warm Up/Mobility", "sectionType": "Normal" },
    { "name": "<cardio-machine-id>", "blockType": "Cardio", "timeMins": 3 },
    { "isSection": true,  "label": "Strength Blocks", "sectionType": "Normal" },
    { "name": "<back-squat-id>", "blockType": "Strength", "sets": 4, "reps": "6",
      "rest": "2:30", "notes": "build to a hard 6; tempo 3-1-1" },
    { "name": "<rdl-id>", "blockType": "Strength", "sets": 3, "reps": "8" }
  ]
}
```

## Example — the week skeleton
```json
{
  "name": "Stronger – Block 4",
  "stream": "Stronger",
  "weeks": [
    { "week": 1, "days": [
      { "day": "2-Day A", "plans": [2], "planOrder": 1, "rows": [ ... ] },
      { "day": "2-Day B", "plans": [2], "planOrder": 2, "rows": [ ... ] },
      { "day": "3-Day 1", "plans": [3], "planOrder": 1, "rows": [ ... ] },
      { "day": "3-Day 2", "plans": [3], "planOrder": 2, "rows": [ ... ] },
      { "day": "3-Day 3", "plans": [3], "planOrder": 3, "rows": [ ... ] },
      { "day": "Day 1 – Lower A", "plans": [4,5], "planOrder": 1, "rows": [ ... ] },
      { "day": "Day 2 – Upper A", "plans": [4,5], "planOrder": 2, "rows": [ ... ] },
      { "day": "Day 3 – Lower B", "plans": [4,5], "planOrder": 3, "rows": [ ... ] },
      { "day": "Day 4 – Upper B", "plans": [4,5], "planOrder": 4, "rows": [ ... ] },
      { "day": "Day 5 – Delts, Arms & Weak Points", "plans": [5], "planOrder": 5, "rows": [ ... ] }
    ] }
    // weeks 2, 3, 4 — same 10-session structure
  ]
}
```
