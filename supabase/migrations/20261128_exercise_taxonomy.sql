-- Exercise taxonomy: replace the free-form `technique` string with three axes
--   area        text    one of: technique, rhythm, theory, ear, creativity, repertoire
--   techniques  text[]  closed list of hand techniques (see lib/taxonomy.ts)
--   format      text    one of: exercise, study, warmup, lick, riff, solo, song
-- The old `technique` column is kept for now as a read fallback.
--
-- Run in the Supabase SQL editor in two steps:
--   PART 1 → creates helper functions and shows a PREVIEW. Changes no data.
--   PART 2 → adds the columns, fills them and adds the constraints.
-- The mapping mirrors classifyLegacy() in lib/taxonomy.ts.


-- ═══════════════════════════════ PART 1 ═══════════════════════════════════

create or replace function public.taxonomy_legacy_tags(technique text)
returns text[] language sql immutable as $$
  select coalesce(array_remove(regexp_split_to_array(trim(coalesce(technique, '')), '\s*,\s*'), ''), '{}')
$$;

create or replace function public.taxonomy_legacy_format(technique text)
returns text language sql immutable as $$
  select case
    when 'Song'    = any(public.taxonomy_legacy_tags(technique)) then 'song'
    when 'Solo'    = any(public.taxonomy_legacy_tags(technique)) then 'solo'
    when 'Lick'    = any(public.taxonomy_legacy_tags(technique)) then 'lick'
    when 'Warm-up' = any(public.taxonomy_legacy_tags(technique)) then 'warmup'
    else 'exercise'
  end
$$;

create or replace function public.taxonomy_legacy_area(technique text, title text)
returns text language sql immutable as $$
  select case
    when title in ('sys_scales_title', 'sys_chords_title', 'sys_harmonization_title') then 'theory'
    when title = 'sys_ear_training_title' then 'ear'
    when title in ('sys_improvisation_title', 'sys_composition_title') then 'creativity'
    when title = 'sys_rhythm_title' then 'rhythm'
    when title = 'sys_speed_title' then 'technique'
    when public.taxonomy_legacy_format(technique) in ('song', 'solo') then 'repertoire'
    when 'Rhythm' = any(public.taxonomy_legacy_tags(technique)) then 'rhythm'
    else 'technique'
  end
$$;

create or replace function public.taxonomy_legacy_techniques(technique text)
returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct m.slug order by m.slug), '{}')
  from (values
    ('Alternate Picking', 'alternate_picking'),
    ('Down Picking',      'downpicking'),
    ('Sweep Picking',     'sweep_picking'),
    ('Hybrid Picking',    'hybrid_picking'),
    ('String Skipping',   'string_skipping'),
    ('Legato',            'legato'),
    ('Tapping',           'tapping'),
    ('Bending',           'bending'),
    ('Vibrato',           'vibrato')
  ) as m(tag, slug)
  where m.tag = any(public.taxonomy_legacy_tags(technique))
$$;

-- PREVIEW: how every exercise would be classified (read-only).
-- Tags that map to nothing ("Solo"/"Song" become a format, "Rhythm" an area) are expected.
select
  e.is_system,
  e.title,
  e.technique                                      as old_technique,
  public.taxonomy_legacy_area(e.technique, e.title) as area,
  public.taxonomy_legacy_format(e.technique)        as format,
  public.taxonomy_legacy_techniques(e.technique)    as techniques
from public.exercises e
order by e.is_system desc, area, e.title;


-- ═══════════════════════════════ PART 2 ═══════════════════════════════════
-- Run after reviewing the preview (fix any row by hand afterwards with an UPDATE).

alter table public.exercises
  add column if not exists area       text   not null default 'technique',
  add column if not exists techniques text[] not null default '{}',
  add column if not exists format     text   not null default 'exercise';

update public.exercises e set
  area       = public.taxonomy_legacy_area(e.technique, e.title),
  format     = public.taxonomy_legacy_format(e.technique),
  techniques = public.taxonomy_legacy_techniques(e.technique);

alter table public.exercises
  add constraint exercises_area_check
    check (area in ('technique', 'rhythm', 'theory', 'ear', 'creativity', 'repertoire')),
  add constraint exercises_format_check
    check (format in ('exercise', 'study', 'warmup', 'lick', 'riff', 'solo', 'song')),
  add constraint exercises_techniques_check
    check (techniques <@ array[
      'alternate_picking', 'downpicking', 'economy_picking', 'sweep_picking',
      'hybrid_picking', 'tremolo_picking', 'string_skipping', 'palm_muting',
      'legato', 'tapping', 'bending', 'vibrato', 'slides', 'stretches',
      'synchronization', 'position_shifts'
    ]::text[]);

create index if not exists exercises_user_area_idx on public.exercises (user_id, area);

-- Helpers are only needed for the backfill.
drop function public.taxonomy_legacy_techniques(text);
drop function public.taxonomy_legacy_area(text, text);
drop function public.taxonomy_legacy_format(text);
drop function public.taxonomy_legacy_tags(text);
