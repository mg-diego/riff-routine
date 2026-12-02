-- Storage review (2026-12-02), after 20261210_rls_hardening.sql.
--
-- 1. guitar_tabs had no SELECT/DELETE policies: removing a score file did nothing, silently.
--    Deleting an exercise or replacing its file left the old .gp behind (storage quota), and the
--    admin user page couldn't list a user's files. Storage's remove() needs SELECT and DELETE.
-- 2. avatars could be listed by anyone ("Avatar public access" / "Avatar public read"), which gives
--    away every user id. The bucket is public, so the image URLs keep working without them.
--    Owners still need SELECT on their own files for the upsert upload. Duplicated policies removed.
-- The files in public buckets (guitar_tabs, avatars, system-library) stay reachable by URL, as now.

-- ── 1. guitar_tabs ──────────────────────────────────────────────────────────
drop policy if exists "guitar_tabs: owner can read" on storage.objects;
drop policy if exists "guitar_tabs: owner can update" on storage.objects;
drop policy if exists "guitar_tabs: owner can delete" on storage.objects;
drop policy if exists "guitar_tabs: admins can read" on storage.objects;

create policy "guitar_tabs: owner can read" on storage.objects
  for select to authenticated
  using (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "guitar_tabs: owner can update" on storage.objects
  for update to authenticated
  using (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "guitar_tabs: owner can delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "guitar_tabs: admins can read" on storage.objects
  for select to authenticated
  using (bucket_id = 'guitar_tabs' and public.is_admin());

-- ── 2. avatars ──────────────────────────────────────────────────────────────
drop policy if exists "Avatar public access" on storage.objects;
drop policy if exists "Avatar public read" on storage.objects;
drop policy if exists "Users can upload their own avatar" on storage.objects; -- same as "Avatar upload"
drop policy if exists "Users can update their own avatar" on storage.objects; -- same as "Avatar update"
drop policy if exists "avatars: owner can read" on storage.objects;

create policy "avatars: owner can read" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
