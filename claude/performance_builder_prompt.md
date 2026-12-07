# Performance (plans-mode) — programme-writing prompt

Paste everything below into your programme-writing Claude (the same chat you use to author a
block before pasting into FitTrack → AI Coach → Open in editor). It produces a plan-gated
4-week Performance block. Keep the OUTPUT FORMAT identical to your Stronger builder prompt — only
the structure changes.

---

TASK: Build the ETL **Performance** programme — a 4-week block, plan-gated.

Output it in the EXACT same draft format you produce for my Stronger blocks (so it pastes straight
into the FitTrack builder). The ONLY additions vs a normal block are two fields on every session:
- `plans`: the day-counts that session belongs to, e.g. [4,5]
- `planOrder`: its 1-based position within each plan (1,2,3…)

STRUCTURE — 10 sessions every week, identical shape across all 4 weeks (progress load/reps/scheme
week to week, don't change the structure):

| session name                        | plans  | planOrder |
|-------------------------------------|--------|-----------|
| 2-Day A                             | [2]    | 1 |
| 2-Day B                             | [2]    | 2 |
| 3-Day 1                             | [3]    | 1 |
| 3-Day 2                             | [3]    | 2 |
| 3-Day 3                             | [3]    | 3 |
| Day 1 – Lower + Engine              | [4,5]  | 1 |
| Day 2 – Upper + Conditioning        | [4,5]  | 2 |
| Day 3 – Lower Power + Intervals     | [4,5]  | 3 |
| Day 4 – Upper + Engine              | [4,5]  | 4 |
| Day 5 – Athletic / Mixed-Modal      | [5]    | 5 |

So: 2-day members get 2 sessions, 3-day get 3, 4-day get Days 1–4, 5-day get Days 1–5.

PERFORMANCE DESIGN RULES (hybrid — every session blends strength + conditioning):
- Each session: Warm Up/Mobility (incl. a 3-min cardio warm-up) → Strength Block(s) → Engine/
  Conditioning → optional finisher.
- 2-day + 3-day sessions are full-body / mixed-modal (they're the member's whole week).
- 4/5-day Days 1–4 use an upper/lower split with a strength emphasis, each paired with an engine or
  conditioning piece (Zone 2, intervals, or mixed-modal — vary the format across the week).
- Day 5 (5-day only) is a full-body athletic / mixed-modal day — power + conditioning, no new heavy
  strength PRs.
- Progress across the 4 weeks: wave the main lifts, keep warm-ups/accessories varied, vary the
  conditioning format week to week.
- Use exercise names from my library exactly as written (the builder resolves them).

NAMING: members never see "2-Day"/"3-Day" — the app renumbers each plan's sessions Day 1…k and
keeps anything after a spaced dash " – " as the subtitle. So keep the emphasis after a " – " on the
4/5-day sessions.

Return all 4 weeks, 10 sessions each, in the usual paste format.
