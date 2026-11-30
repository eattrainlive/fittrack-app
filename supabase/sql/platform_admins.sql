-- ============================================================================
-- PLATFORM ADMINS — the super-admin layer above gym staff (you + Barrie).
-- A platform admin can see and manage ALL gyms via the Platform console
-- (manage-gyms edge function). This is distinct from is_staff(), which is
-- per-gym. Keep this list tiny.
-- ============================================================================

create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  note       text,
  created_at timestamptz not null default now()
);

-- Helper used by the edge function and (via self-read) the client.
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid());
$$;

-- RLS: a user may read ONLY their own row (so the app can show/hide the Platform
-- nav for them). All writes happen with the service role (edge fn / this SQL).
alter table public.platform_admins enable row level security;
drop policy if exists platform_admins_self on public.platform_admins;
create policy platform_admins_self on public.platform_admins
  for select to authenticated using (user_id = auth.uid());

-- Seed Michael (coach account from data_isolation_hardening.sql).
insert into public.platform_admins (user_id, email, note)
values ('15a570f0-9c6b-44cd-b07d-16bc6030d4a1', 'michael@eattrainlivesmart.co.uk', 'Michael (founder)')
on conflict (user_id) do nothing;

-- Add Barrie once he has an account — get his user_id from Supabase Auth → Users
-- (or: select id from auth.users where email = 'barrie@...'), then:
--   insert into public.platform_admins (user_id, email, note)
--   values ('<barrie-user-id>', 'barrie@...', 'Barrie (PT Genius)')
--   on conflict (user_id) do nothing;
