-- New training activity: practise over the original recording (player mode 'audio').
-- The audio files never reach the database: they stay in the user's browser (IndexedDB).
-- This catalog row only gives the activity its title, its place in Training (Repertoire)
-- and an id to log practice time against, like the other tools.
--
-- Run once, after 20261201_catalog_in_library.sql, in the Supabase SQL editor.

insert into public.exercises (user_id, title, notes, slug, kind, area, techniques, format, has_bpm, difficulty, is_system, technique, translations)
select
  null,
  'Practicar con la grabación',
  'Carga el MP3 de la canción que estás sacando: ralentízala sin cambiar el tono, cambia el tono sin cambiar la velocidad y repite en bucle el pasaje que quieras.',
  'audio',
  'tool',
  'repertoire',
  '{}',
  'exercise',
  false,
  1,
  true,
  null,
  jsonb_build_object(
    'es', jsonb_build_object(
      'title', 'Practicar con la grabación',
      'notes', 'Carga el MP3 de la canción que estás sacando: ralentízala sin cambiar el tono, cambia el tono sin cambiar la velocidad y repite en bucle el pasaje que quieras.'),
    'en', jsonb_build_object(
      'title', 'Practise with the recording',
      'notes', 'Load the MP3 of the song you are learning: slow it down without changing the pitch, change the pitch without changing the speed and loop any passage.'))
where not exists (select 1 from public.exercises where slug = 'audio');
