-- ============================================================================
-- ROLLBACK for tenant_phase2b_2_rls_isolation.sql
-- Restores every policy to its ORIGINAL pre-isolation form (no gym filter).
-- Instant, data-safe. Run this if the isolation flip causes any visibility
-- problem for ETL members/staff.
-- ============================================================================

-- staff for-all policies → back to is_staff() only
drop policy if exists scan_events_staff_all on public.scan_events;
create policy scan_events_staff_all on public.scan_events for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists fob_entries_staff on public.fob_entries;
create policy fob_entries_staff on public.fob_entries for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists xmas_raffle_staff on public.xmas_raffle;
create policy xmas_raffle_staff on public.xmas_raffle for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists content_posts_staff on public.content_posts;
create policy content_posts_staff on public.content_posts for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists cp_staff on public.coaching_preferences;
create policy cp_staff on public.coaching_preferences for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists equipment_faults_staff on public.equipment_faults;
create policy equipment_faults_staff on public.equipment_faults for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists member_emails_staff on public.member_emails;
create policy member_emails_staff on public.member_emails for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists sr_staff on public.stream_recipes;
create policy sr_staff on public.stream_recipes for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_announcements_staff on public.staff_announcements;
create policy staff_announcements_staff on public.staff_announcements for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_events_staff on public.staff_events;
create policy staff_events_staff on public.staff_events for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_guides_staff_all on public.staff_guides;
create policy staff_guides_staff_all on public.staff_guides for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_reminders_staff on public.staff_reminders;
create policy staff_reminders_staff on public.staff_reminders for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_supplies_staff on public.staff_supplies;
create policy staff_supplies_staff on public.staff_supplies for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_trial_stage_write on public.staff_trial_stage;
create policy staff_trial_stage_write on public.staff_trial_stage for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- staff for-select policies → back to is_staff() only
drop policy if exists member_goals_staff_read on public.member_goals;
create policy member_goals_staff_read on public.member_goals for select to authenticated
  using (public.is_staff());

drop policy if exists mm_staff_read on public.member_macros;
create policy mm_staff_read on public.member_macros for select to authenticated
  using (public.is_staff());

drop policy if exists mm_staff_read on public.member_measurements;
create policy mm_staff_read on public.member_measurements for select to authenticated
  using (public.is_staff());

drop policy if exists mp_staff_read on public.member_photos;
create policy mp_staff_read on public.member_photos for select to authenticated
  using (public.is_staff());

drop policy if exists staff_trial_stage_read on public.staff_trial_stage;
create policy staff_trial_stage_read on public.staff_trial_stage for select to authenticated
  using (public.is_staff());

-- broad reads → back to using(true)
drop policy if exists wow_read on public.workout_of_week;
create policy wow_read on public.workout_of_week for select to authenticated using (true);

drop policy if exists wowr_read on public.wow_results;
create policy wowr_read on public.wow_results for select to authenticated using (true);

drop policy if exists xmas_raffle_read on public.xmas_raffle;
create policy xmas_raffle_read on public.xmas_raffle for select to authenticated using (true);

drop policy if exists resources_read on public.resources;
create policy resources_read on public.resources for select to authenticated using (true);

drop policy if exists resource_sections_read on public.resource_sections;
create policy resource_sections_read on public.resource_sections for select to authenticated using (true);
