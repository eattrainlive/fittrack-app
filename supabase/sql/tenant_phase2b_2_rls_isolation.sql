-- ============================================================================
-- PHASE 2b-2 — RLS ISOLATION FLIP  ⚠️ STAGING-FIRST. DO NOT RUN BLIND ON PROD.
-- ----------------------------------------------------------------------------
-- Turns on tenant isolation by adding `gym_id = current_gym_id()` to the policies
-- that currently let a staff user (or any member) see ACROSS gyms. It does NOT
-- touch member-own-row policies (already self-scoped) or intentional public reads.
--
-- WHY IT'S SAFE FOR ETL *IF PREREQS DONE*: with phase2b-1 run, current_gym_id()
-- returns 'etl' for every signed-in ETL user, and all rows are gym_id='etl', so
-- `gym_id = current_gym_id()` = `gym_id = 'etl'` = every ETL row. Behaviour is
-- identical for a single tenant. The ONLY failure mode is current_gym_id()
-- returning something other than 'etl' for an ETL user — which 2b-1's coalesce
-- prevents.
--
-- PREREQS (in order): tenant_phase1_foundations.sql, tenant_phase2_gym_id.sql,
--                     tenant_phase2b_1_resolver_and_autostamp.sql.
-- ROLLBACK: tenant_phase2b_2_ROLLBACK.sql restores every policy below to its
--           original (pre-isolation) form. Each change is drop+recreate, so a
--           revert is instant and loses no data.
--
-- HOW TO RUN SAFELY:
--   1. Run on a STAGING Supabase (or behind a throwaway 2nd tenant) first.
--   2. Log in as an ETL member + as staff; confirm the app looks identical
--      (home, workouts, challenge, staff hub, resources all still populated).
--   3. Create a test gym + test member; confirm they see ZERO ETL rows.
--   4. Only then consider production — and keep the ROLLBACK file to hand.
-- ============================================================================

-- ── Staff "see everything" → staff see only THEIR gym ───────────────────────
-- Pattern: using (is_staff()) [with check (is_staff())]
--       →  using (is_staff() and gym_id = current_gym_id()) [with check ...]

-- for-all staff policies (read + write)
drop policy if exists scan_events_staff_all on public.scan_events;
create policy scan_events_staff_all on public.scan_events for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists fob_entries_staff on public.fob_entries;
create policy fob_entries_staff on public.fob_entries for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists xmas_raffle_staff on public.xmas_raffle;
create policy xmas_raffle_staff on public.xmas_raffle for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists content_posts_staff on public.content_posts;
create policy content_posts_staff on public.content_posts for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists cp_staff on public.coaching_preferences;
create policy cp_staff on public.coaching_preferences for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists equipment_faults_staff on public.equipment_faults;
create policy equipment_faults_staff on public.equipment_faults for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists member_emails_staff on public.member_emails;
create policy member_emails_staff on public.member_emails for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists sr_staff on public.stream_recipes;
create policy sr_staff on public.stream_recipes for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_announcements_staff on public.staff_announcements;
create policy staff_announcements_staff on public.staff_announcements for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_events_staff on public.staff_events;
create policy staff_events_staff on public.staff_events for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_guides_staff_all on public.staff_guides;
create policy staff_guides_staff_all on public.staff_guides for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_reminders_staff on public.staff_reminders;
create policy staff_reminders_staff on public.staff_reminders for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_supplies_staff on public.staff_supplies;
create policy staff_supplies_staff on public.staff_supplies for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_trial_stage_write on public.staff_trial_stage;
create policy staff_trial_stage_write on public.staff_trial_stage for all to authenticated
  using (public.is_staff() and gym_id = current_gym_id())
  with check (public.is_staff() and gym_id = current_gym_id());

-- for-select staff-read policies (no check clause)
drop policy if exists member_goals_staff_read on public.member_goals;
create policy member_goals_staff_read on public.member_goals for select to authenticated
  using (public.is_staff() and gym_id = current_gym_id());

drop policy if exists mm_staff_read on public.member_macros;
create policy mm_staff_read on public.member_macros for select to authenticated
  using (public.is_staff() and gym_id = current_gym_id());

drop policy if exists mm_staff_read on public.member_measurements;
create policy mm_staff_read on public.member_measurements for select to authenticated
  using (public.is_staff() and gym_id = current_gym_id());

drop policy if exists mp_staff_read on public.member_photos;
create policy mp_staff_read on public.member_photos for select to authenticated
  using (public.is_staff() and gym_id = current_gym_id());

drop policy if exists staff_trial_stage_read on public.staff_trial_stage;
create policy staff_trial_stage_read on public.staff_trial_stage for select to authenticated
  using (public.is_staff() and gym_id = current_gym_id());

-- ── Broad "any signed-in user reads all" → read only THEIR gym's rows ───────
-- Pattern: for select using (true) → using (gym_id = current_gym_id())
drop policy if exists wow_read on public.workout_of_week;
create policy wow_read on public.workout_of_week for select to authenticated
  using (gym_id = current_gym_id());

drop policy if exists wowr_read on public.wow_results;
create policy wowr_read on public.wow_results for select to authenticated
  using (gym_id = current_gym_id());

drop policy if exists xmas_raffle_read on public.xmas_raffle;
create policy xmas_raffle_read on public.xmas_raffle for select to authenticated
  using (gym_id = current_gym_id());

drop policy if exists resources_read on public.resources;
create policy resources_read on public.resources for select to authenticated
  using (gym_id = current_gym_id());

drop policy if exists resource_sections_read on public.resource_sections;
create policy resource_sections_read on public.resource_sections for select to authenticated
  using (gym_id = current_gym_id());

-- ============================================================================
-- STILL TO DO per-table (not in this file — need their exact current bodies,
-- handle on staging the same way):
--   • workout_of_week wow_insert/update/delete (using true) — add gym to checks.
--   • community_* (author-own + "not hidden" + staff) — add gym to the staff/
--     public arms, keep author-own.
--   • wellness_tracks, community_events, community_event_rsvps reads/writes.
--   • member-own-row policies (personal_records, coach_notes, member_goals_own,
--     mm_own, mp_own, trial_goals_own, scan_events_member_self_read, wowr own,
--     member_emails_read_own) — already self-scoped; add gym only for defence
--     in depth, not required for isolation.
--   • resources_write / resource_sections_write — currently hardcoded to
--     michael@eattrainlivesmart.co.uk; replace with is_staff()+gym per tenant.
--   • programme_history/chats, workout_history, custom_workouts, block_scores,
--     food_diary, macro_logs, member_macros own, saved_meal_plans, etc. —
--     confirm each is member-own (safe) or add gym to any broad policy.
-- ============================================================================
