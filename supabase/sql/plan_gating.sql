-- Plan-gated visibility: programme-level gating mode + plan structure.
-- Per-session fields (plans, planOrder) live inside the existing `workouts` jsonb,
-- so they need no schema change. Only these two programme-level fields are new.
-- Columns are quoted camelCase to match the keys the app upserts.
--
-- EVERY existing programme becomes 'minDays' (the NOT NULL default backfills them),
-- i.e. nothing changes behaviour. Only Stronger Block 3 is later set to 'plans'.

alter table public.programs
  add column if not exists "gatingMode" text not null default 'minDays';
alter table public.programs
  add column if not exists "planStructure" jsonb;

-- Belt-and-braces backfill (default already covers existing rows).
update public.programs set "gatingMode" = 'minDays' where "gatingMode" is null;

-- To put a programme into plans mode (example — do NOT run for any other programme):
--   update public.programs
--   set "gatingMode" = 'plans',
--       "planStructure" = '{"plans":{"2":2,"3":3,"4":4,"5":5}}'::jsonb
--   where id = '<stronger-block-3-id>';
