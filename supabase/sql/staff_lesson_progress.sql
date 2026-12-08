-- Staff Education: who has completed which lesson.
-- One row per staff member per lesson. A row = that staff member finished every
-- step of that lesson. Any staff member can READ all rows (so Michael can see who
-- has done what); each staff member can only WRITE their own row. Safe to re-run.

create table if not exists public.staff_lesson_progress (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid(),  -- the staff member (stable identity)
  lesson_id     text not null,                      -- e.g. 'ai_programme_v1'
  lesson_title  text,                               -- snapshot of the title for display
  staff_name    text,                               -- display name at time of completion
  completed_at  timestamptz default now(),
  updated_at    timestamptz default now(),
  unique (user_id, lesson_id)
);

create index if not exists staff_lesson_progress_lesson_idx
  on public.staff_lesson_progress(lesson_id);

alter table public.staff_lesson_progress enable row level security;

-- Any staff member can read every row (needed for the "who's done it" panel).
drop policy if exists staff_lesson_progress_read on public.staff_lesson_progress;
create policy staff_lesson_progress_read on public.staff_lesson_progress
  for select to authenticated
  using (public.is_staff());

-- A staff member can only create/update/remove their OWN completion row.
drop policy if exists staff_lesson_progress_write_own on public.staff_lesson_progress;
create policy staff_lesson_progress_write_own on public.staff_lesson_progress
  for all to authenticated
  using (public.is_staff() and user_id = auth.uid())
  with check (public.is_staff() and user_id = auth.uid());

notify pgrst, 'reload schema';
