-- Catalog + library: saving a system exercise no longer copies it.
--
--   exercises        content. user_id null = catalog (system); user_id set = the user's own.
--                      slug          stable id for catalog rows (tools: the player mode name)
--                      kind          'score' (practised with a score/metronome) | 'tool' (a player mode)
--                      translations  {"es": {"title","notes"}, "en": {...}} for catalog rows
--                      source_id     own exercise duplicated from another one ("duplicate to edit")
--   library_items    a catalog score saved by a user, plus the user's own data on it (bpm_goal).
--                    Own exercises are always in the library and need no row.
--   library_exercises  view: what the current user sees in their library (own + saved).
--
-- Practising a catalog score logs against the catalog row itself and saves it to the
-- library (trigger below). Saves do not count towards the free-tier exercise limit.
--
-- Requires 20261129_exercise_cover.sql (cover_url). Run once in the Supabase SQL editor.


-- ── 1. New columns ────────────────────────────────────────────────────────────

alter table public.exercises
  add column if not exists slug         text,
  add column if not exists kind         text  not null default 'score',
  add column if not exists translations jsonb not null default '{}'::jsonb,
  add column if not exists source_id    uuid  references public.exercises (id) on delete set null;

alter table public.exercises
  add constraint exercises_kind_check check (kind in ('score', 'tool'));

create unique index if not exists exercises_slug_unique on public.exercises (slug) where slug is not null;


-- ── 2. Catalog content: real text instead of i18n keys ───────────────────────

with t (key, slug, kind, es_title, es_notes, en_title, en_notes) as (values
  ('sys_composition_title', 'composition', 'tool', 'Composición', 'Espacio dedicado a la creación de ideas originales. Utiliza este tiempo para desarrollar motivos melódicos, progresiones de acordes o riffs desde cero.', 'Composition', 'Dedicated space for creating original ideas. Use this time to develop melodic motifs, chord progressions, or riffs from scratch.'),
  ('sys_improvisation_title', 'improvisation', 'tool', 'Improvisación', 'Improvisación libre. Pon a prueba tus licks, fraseo y musicalidad sin depender de una partitura.', 'Improvisation', 'Free improvisation. Test your licks, phrasing, and musicality without relying on a score.'),
  ('sys_scales_title', 'scales', 'tool', 'Escalas', 'Practica las escalas de arriba a abajo usando el metrónomo. Concéntrate en la precisión de ambas manos.', 'Scales', 'Practice scales up and down using the metronome. Focus on the precision of both hands.'),
  ('sys_chords_title', 'chords', 'tool', 'Acordes', 'Domina el mástil practicando acordes e inversiones en cualquier posición.', 'Chords', 'Master the fretboard by practicing chords and inversions in any position.'),
  ('sys_rhythm_title', 'rhythm', 'tool', 'Rítmica', 'Entrena tu reloj interno con la Pirámide de Subdivisión.', 'Rhythm', 'Master your internal clock with the Subdivision Pyramid.'),
  ('sys_ear_training_title', 'earTraining', 'tool', 'Entrenamiento auditivo', 'Entrena tu oído para reconocer la cualidad y estructura de los acordes.', 'Ear Training', 'Train your ears to recognize chord qualities and structures.'),
  ('sys_harmonization_title', 'harmonization', 'tool', 'Armonización', 'Explora matrices de acordes diatónicos a través de múltiples modos. Encuentra acordes pivote al instante para modular o componer pistas desde una perspectiva global.', 'Harmonization', 'Explore diatonic chord matrices across multiple modes. Find pivot chords instantly to modulate or compose backing tracks from a bird''s-eye view.'),
  ('sys_speed_title', 'speed', 'tool', 'Velocidad', 'Traduce el tempo del metrónomo entre subdivisiones y repite licks de 16 notas para subir tu velocidad limpia.', 'Speed', 'Translate your metronome tempo across subdivisions and loop 16-note licks to push your clean top speed.'),
  ('sys_3_notes_beat_title', '3-notes-beat', 'score', '3 notas por pulso', 'Ejercicio rítmico basado en tresillos. Ideal para desarrollar el sentido del tiempo en compases compuestos o licks de blues y rock.', '3 Notes per Beat', 'Rhythmic exercise based on triplets. Perfect for developing timing in compound meters or blues and rock licks.'),
  ('sys_4_notes_beat_title', '4-notes-beat', 'score', '4 notas por pulso', 'Práctica de semicorcheas para mejorar la velocidad y la subdivisión binaria. Fundamental para pasajes rápidos y shred.', '4 Notes per Beat', 'Sixteenth note practice to improve speed and binary subdivision. Essential for fast passages and shredding.'),
  ('sys_3_strings_sweep_title', '3-strings-sweep', 'score', 'Sweep picking de 3 cuerdas', 'Enfócate en el movimiento fluido de la púa como si fuera un solo trazo. Mantén la sincronización perfecta con la mano del mástil para evitar que las notas se mezclen.', '3-String Sweep Picking', 'Focus on a fluid, single-stroke picking motion. Ensure perfect synchronization with your fretting hand to prevent notes from bleeding into each other.'),
  ('sys_5_strings_sweep_title', '5-strings-sweep', 'score', 'Sweep picking de 5 cuerdas', 'Controla el balanceo de la mano derecha a través de las 5 cuerdas. Es vital el uso del ''palm muting'' sutil y el ''fret-hand muting'' para mantener la claridad de cada arpegio.', '5-String Sweep Picking', 'Control the pick hand''s follow-through across all 5 strings. Subtle palm muting and fret-hand muting are vital to maintain clarity in each arpeggio shape.'),
  ('sys_tapping_ex01_title', 'tapping-ex01', 'score', 'Tapping básico: tríadas y arpegios', 'Enfócate en la fuerza del impacto del dedo de la mano derecha. La nota debe sonar con la misma intensidad que si fuera pulsada por la mano izquierda.', 'Basic Tapping: Triads and Arpeggios', 'Focus on the impact strength of your tapping finger. The note should sound with the same intensity as a hammer-on from the fretting hand.'),
  ('sys_tapping_ex02_title', 'tapping-ex02', 'score', 'Tapping multicuerda: flujo lineal', 'Ejercicio avanzado que recorre todas las cuerdas. Mantén la mano derecha relajada y asegúrate de mutear las cuerdas adyacentes para evitar ruidos indeseados.', 'Multi-String Tapping: Linear Flow', 'Advanced exercise traversing all strings. Keep your tapping hand relaxed and ensure adjacent strings are muted to avoid unwanted noise.')
)
update public.exercises e set
  slug         = t.slug,
  kind         = t.kind,
  title        = t.es_title,
  notes        = t.es_notes,
  technique    = null,
  translations = jsonb_build_object(
    'es', jsonb_build_object('title', t.es_title, 'notes', t.es_notes),
    'en', jsonb_build_object('title', t.en_title, 'notes', t.en_notes))
from t
where e.user_id is null and e.title = t.key;

-- Any catalog row left without a slug was added by hand: review it.
select id, title from public.exercises where user_id is null and slug is null;


-- ── 3. Library items ──────────────────────────────────────────────────────────

create table if not exists public.library_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  bpm_goal    integer check (bpm_goal between 1 and 400),
  added_at    timestamptz not null default now(),
  constraint library_items_unique_exercise unique (user_id, exercise_id)
);

alter table public.library_items enable row level security;

create policy "library_items: owner can read"   on public.library_items for select using (auth.uid() = user_id);
create policy "library_items: owner can update" on public.library_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "library_items: owner can delete" on public.library_items for delete using (auth.uid() = user_id);
-- Only catalog scores can be saved (own exercises are in the library already; tools live in Explore).
create policy "library_items: owner can save catalog scores" on public.library_items for insert with check (
  auth.uid() = user_id
  and exists (select 1 from public.exercises e where e.id = exercise_id and e.user_id is null and e.kind = 'score')
);


-- ── 4. Old forks → library items ─────────────────────────────────────────────
-- Each fork becomes a saved catalog item; its history, routines, rotation and goals
-- move to the catalog row. Then the copies are deleted.

insert into public.library_items (user_id, exercise_id, bpm_goal, added_at)
select f.user_id, f.forked_from, f.bpm_goal, f.created_at
from public.exercises f
where f.forked_from is not null and f.user_id is not null
on conflict (user_id, exercise_id) do nothing;

update public.practice_logs l set exercise_id = f.forked_from
from public.exercises f where l.exercise_id = f.id and f.forked_from is not null;

update public.routine_exercises r set exercise_id = f.forked_from
from public.exercises f where r.exercise_id = f.id and f.forked_from is not null;

update public.rotation_items r set exercise_id = f.forked_from
from public.exercises f
where r.exercise_id = f.id and f.forked_from is not null
  and not exists (select 1 from public.rotation_items r2 where r2.user_id = r.user_id and r2.exercise_id = f.forked_from);

update public.tempo_goals g set exercise_id = f.forked_from
from public.exercises f
where g.exercise_id = f.id and f.forked_from is not null
  and not exists (select 1 from public.tempo_goals g2
                  where g2.user_id = g.user_id and g2.exercise_id = f.forked_from and g2.completed_at is null);

delete from public.exercises where forked_from is not null;

alter table public.exercises drop column forked_from;


-- ── 5. Practising a catalog score saves it ───────────────────────────────────

create or replace function public.save_practised_catalog_score()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.library_items (user_id, exercise_id)
  select new.user_id, e.id from public.exercises e
  where e.id = new.exercise_id and e.user_id is null and e.kind = 'score'
  on conflict (user_id, exercise_id) do nothing;
  return new;
end;
$$;

drop trigger if exists practice_logs_save_catalog_score on public.practice_logs;
create trigger practice_logs_save_catalog_score
  after insert on public.practice_logs
  for each row execute function public.save_practised_catalog_score();


-- ── 6. Library view ──────────────────────────────────────────────────────────
-- Same shape as an exercise row, with the user's goal and two extras:
--   is_catalog  true for saved catalog scores
--   added_at    when it entered the library

create or replace view public.library_exercises with (security_invoker = true) as
select
  e.id, e.user_id, e.title, e.file_url, e.file_type, e.technique,
  e.area, e.techniques, e.format,
  e.bpm_suggested,
  case when e.user_id is null then li.bpm_goal else e.bpm_goal end as bpm_goal,
  e.difficulty, e.notes, e.created_at, e.has_bpm, e.is_system, e.cover_url,
  e.slug, e.kind, e.translations, e.source_id,
  (e.user_id is null)                as is_catalog,
  coalesce(li.added_at, e.created_at) as added_at
from public.exercises e
left join public.library_items li on li.exercise_id = e.id and li.user_id = auth.uid()
where e.user_id = auth.uid() or li.id is not null;

grant select on public.library_exercises to authenticated;
