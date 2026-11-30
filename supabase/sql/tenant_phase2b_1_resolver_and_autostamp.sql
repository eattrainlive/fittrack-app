-- ============================================================================
-- PHASE 2b-1 — resolver hardening + auto-stamp gym_id on insert
-- ----------------------------------------------------------------------------
-- SAFE TO RUN ON PRODUCTION NOW. Both changes are no-ops for single-tenant ETL
-- (everything resolves to 'etl'), but they make the later RLS flip safe and
-- remove the need to touch insert code all over the app.
--   1. current_gym_id() can NEVER return null for a signed-in user — it falls
--      back to 'etl'. This is the key safety net: when RLS later filters on
--      `gym_id = current_gym_id()`, a user with no explicit mapping still sees
--      ETL data instead of an empty app.
--   2. New rows auto-stamp their gym: the tenant tables' gym_id default becomes
--      current_gym_id() instead of the constant 'etl', so a logged-in user's
--      inserts carry THEIR gym with no app changes. (Service-role/edge inserts,
--      where auth.uid() is null, still default to 'etl' — fine for one tenant;
--      multi-gym edge functions must pass gym_id explicitly.)
-- Requires: tenant_phase1_foundations.sql + tenant_phase2_gym_id.sql first.
-- ============================================================================

-- 1) Resolver never returns null (defaults to 'etl').
create or replace function public.current_gym_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select gym_id from public.staff_users where user_id = auth.uid() limit 1),
    (select gym_id from public.members    where id      = auth.uid() limit 1),
    'etl'
  );
$$;

-- 2) Auto-stamp: new rows default gym_id to the inserting user's gym.
do $$
declare
  t text;
  tenant_tables text[] := array[
    'programme_history','programme_chats','workout_history','custom_workouts',
    'block_scores','personal_records','workout_of_week','wow_results',
    'xmas_raffle','erg_challenge_logs','scan_events','fob_entries','evolt_scans',
    'member_habits','habit_checkins','checklist_log','wellness_tracks',
    'food_diary','macro_logs','member_macros','member_nutrition','saved_meal_plans',
    'stream_recipes','member_goals','member_measurements','member_photos',
    'member_emails','par_q','coaching_preferences','trial_goals',
    'community_posts','community_comments','community_reactions','community_events',
    'community_event_rsvps','resources','resource_sections','content_posts',
    'staff_reminders','staff_announcements','staff_events','staff_guides',
    'staff_supplies','coach_notes','staff_trial_stage','equipment_faults',
    'member_links'
    -- NOTE: gym_members is intentionally omitted — its gym_id comes from the
    -- import/webhook source, not from whoever happens to be inserting.
  ];
begin
  foreach t in array tenant_tables loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format(
      'alter table public.%I alter column gym_id set default current_gym_id();', t);
  end loop;
end $$;
