-- ============================================================================
-- ADD A MOCK GYM — stand up a second tenant to test branding live.
-- Safe on production: it only adds a new gyms row + reassigns ONE test member.
-- It does NOT change ETL or any RLS. Edit the values and run.
-- ============================================================================

-- 1) The new tenant + its branding (edit colours/name/logo as you like).
--    Colours are HSL triples (like index.css). Example below = orange brand.
insert into public.gyms (id, name, branding, features)
values (
  'ironworks',                                   -- <- the gym's slug (lowercase, no spaces)
  'Ironworks Strength',                          -- <- internal name
  jsonb_build_object(
    'app_name',   'Ironworks',                   -- <- app/tab name members see
    'brand_name', 'Ironworks Strength',          -- <- "Powered by ..." label
    'tagline',    'Powered by Ironworks Strength',
    'logo_light', 'https://vibe.filesafe.space/1783496939163756206/attachments/43e3e84e-8d06-4052-93d2-8ba0c5f1ea44.png',
    'logo_dark',  'https://vibe.filesafe.space/1783496939163756206/attachments/ca530c1e-8f9e-4207-b3c5-8979aab63404.png',
    'theme', jsonb_build_object(
      'primary',         '20 90% 52%',           -- <- orange; change to taste
      'accent',          '38 95% 55%',
      'ring',            '20 90% 52%',
      'sidebar_primary', '20 90% 52%'
    )
  ),
  '{}'::jsonb
)
on conflict (id) do update
  set name = excluded.name, branding = excluded.branding;

-- 2) Assign a TEST member to this gym.
--    First: sign up a throwaway account in the app (creates its members row).
--    Then run this with that account's email to move them onto the mock gym.
--    (Leave ETL members untouched — only this one email changes.)
update public.members
set gym_id = 'ironworks'
where lower(email) = lower('TEST_MEMBER_EMAIL_HERE');   -- <- the test account's email

-- 3) (Optional) make a test STAFF member for the mock gym instead/as well:
-- update public.staff_users set gym_id = 'ironworks'
-- where user_id = 'THE_TEST_STAFF_AUTH_UID';

-- 4) Verify:
--   select id, name, branding->>'app_name' as app, branding->'theme'->>'primary' as primary from public.gyms;
--   select email, gym_id from public.members where gym_id = 'ironworks';
-- Then log in as the test member — the app should wear the Ironworks brand.
-- To undo: delete from public.gyms where id='ironworks' (after moving the test
-- member back: update public.members set gym_id='etl' where gym_id='ironworks').
