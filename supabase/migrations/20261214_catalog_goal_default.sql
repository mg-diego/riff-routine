-- Catalog scores now come with a goal tempo (content/catalog: each exercise's bpm.goal), but the
-- library view only showed the user's own goal for them (library_items.bpm_goal), so the player's
-- "Goal" field and the library were empty while the collection page said "60 → 110 BPM".
-- Now the user's goal wins and the catalog's is the default.
--
-- Same view as 20261201_catalog_in_library.sql except for the bpm_goal line.
-- Run once, in the Supabase SQL editor. Without it everything works; catalog goals just stay hidden.

create or replace view public.library_exercises with (security_invoker = true) as
select
  e.id, e.user_id, e.title, e.file_url, e.file_type, e.technique,
  e.area, e.techniques, e.format,
  e.bpm_suggested,
  case when e.user_id is null then coalesce(li.bpm_goal, e.bpm_goal) else e.bpm_goal end as bpm_goal,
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
