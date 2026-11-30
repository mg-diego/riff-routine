-- Catalog scores are in every user's library by default (no saving needed).
-- A user can hide one; library_items keeps that choice plus their own goal.
--   library_items.hidden  true = the user took it out of their library (history kept)
-- New catalog scores show up for everyone as soon as they are added.
--
-- Run after 20261130_catalog_library.sql, once, in the Supabase SQL editor.

alter table public.library_items add column if not exists hidden boolean not null default false;

-- Practising a hidden catalog score brings it back.
create or replace function public.save_practised_catalog_score()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.library_items (user_id, exercise_id)
  select new.user_id, e.id from public.exercises e
  where e.id = new.exercise_id and e.user_id is null and e.kind = 'score'
  on conflict (user_id, exercise_id) do update set hidden = false;
  return new;
end;
$$;

-- Library = own exercises + every catalog score the user has not hidden.
create or replace view public.library_exercises with (security_invoker = true) as
select
  e.id, e.user_id, e.title, e.file_url, e.file_type, e.technique,
  e.area, e.techniques, e.format,
  e.bpm_suggested,
  case when e.user_id is null then li.bpm_goal else e.bpm_goal end as bpm_goal,
  e.difficulty, e.notes, e.created_at, e.has_bpm, e.is_system, e.cover_url,
  e.slug, e.kind, e.translations, e.source_id,
  (e.user_id is null) as is_catalog,
  -- Catalog scores keep the catalog's date, so practising or setting a goal doesn't reorder the list.
  e.created_at        as added_at
from public.exercises e
left join public.library_items li on li.exercise_id = e.id and li.user_id = auth.uid()
where e.user_id = auth.uid()
   or (e.user_id is null and e.kind = 'score' and not coalesce(li.hidden, false));

grant select on public.library_exercises to authenticated;
