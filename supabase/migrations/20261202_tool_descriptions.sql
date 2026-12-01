-- Catalog text for the three chord tools, so each one says what it is for:
--   chords         look up   (a dictionary of every chord, position and inversion)
--   harmonization  understand and practise   (the chords of a scale, then drills in every key)
--   composition    create    (write a song: sections, chords, lyrics)
-- The old harmonization text promised pivot chords and modulation, which the panel doesn't do.
--
-- Run after 20261201_catalog_in_library.sql, once, in the Supabase SQL editor.

with t (slug, es_title, es_notes, en_title, en_notes) as (values
  ('chords', 'Diccionario de acordes',
   'Busca cualquier acorde y míralo en todas sus posiciones, con inversiones y bajos alternativos.',
   'Chord dictionary',
   'Look up any chord and see every position, with inversions and alternative bass notes.'),
  ('harmonization', 'Armonización',
   'Entiende qué acordes salen de una escala y qué papel tiene cada uno. Después practica a cambiar entre ellos en bucle y en todas las tonalidades.',
   'Harmonization',
   'Understand which chords a scale gives you and what role each one plays. Then practise moving between them on a loop, in every key.'),
  ('composition', 'Composición',
   'Crea tu propia canción: elige la tonalidad, ordena los acordes en secciones y apunta la letra. El taller te sugiere qué acorde puede venir después.',
   'Composition',
   'Write your own song: pick a key, arrange chords into sections and jot down the lyrics. The workshop suggests which chord could come next.')
)
update public.exercises e set
  title        = t.es_title,
  notes        = t.es_notes,
  translations = jsonb_build_object(
    'es', jsonb_build_object('title', t.es_title, 'notes', t.es_notes),
    'en', jsonb_build_object('title', t.en_title, 'notes', t.en_notes))
from t
where e.user_id is null and e.slug = t.slug and e.kind = 'tool';
