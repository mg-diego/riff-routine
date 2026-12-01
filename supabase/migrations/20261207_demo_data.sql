-- Demo account (demo@riffroutine.com): content and practice history that never go stale.
--
-- Everyone who clicks "Explore as guest" shares this login, so whatever visitors add or
-- delete stays there. reset_demo_data() puts the account back to a known state:
--   · library: 7 own exercises + 4 catalog scores with goals, 4 pieces in rotation
--   · 3 routines (the free-tier limit)
--   · a year of practice up to the last evening: sessions, logs with the BPM climbing
--     (the speed tool in varied subdivisions, the rhythm tool with its level), tempo goals
--     (one finished) and evaluated rhythm passes (if that table exists)
-- Each calendar day gets the same activity on every run (seeded by its date), so the
-- heatmap slides along day by day instead of reshuffling. The current streak grows by one
-- day each day from 7 to 27 and then starts over.
--
-- pg_cron runs it every night at 22:30 UTC, once the day's sessions (17:00–22:00 UTC) are
-- in the past: from then on the last practice is "today" in Europe and "yesterday" or
-- "today" in the Americas, so the streak never shows 0. Run by hand during the day, it
-- stops at yesterday.
--     select public.reset_demo_data();
--
-- ⚠ Replaces everything the demo user has (the old hand-made inserts included).
-- Requires the rotation + tempo goals (20261127), catalog (20261130) and practice-log
-- detail (20261206_practice_log_detail) migrations.
-- Run once in the Supabase SQL editor; it schedules the job and runs the reset right away.


-- ── Deterministic "random" number in [0, 1) from a text seed ─────────────────

create or replace function public.demo_rand(seed text)
returns double precision
language sql
immutable
as $$
  select ((('x' || substr(md5(seed), 1, 8))::bit(32)::int)::bigint + 2147483648) / 4294967296::double precision;
$$;


-- ── One practice session: logs the exercises one after another from p_start ──
-- Only for reset_demo_data(): reads its temp table _demo_ex. Returns when the session ended.

create or replace function public.demo_practice(
  p_user uuid, p_routine uuid, p_start timestamptz, p_keys text[], p_minutes int[], p_seed text)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  age   int := (now() at time zone 'utc')::date - (p_start at time zone 'utc')::date;
  sess  uuid;
  t     timestamptz := p_start;
  x     record;
  dur   int;
  total int := 0;
  pb    int;
  bpm   int;
begin
  insert into practice_sessions (user_id, routine_id, started_at)
  values (p_user, p_routine, p_start)
  returning id into sess;

  for i in 1 .. coalesce(array_length(p_keys, 1), 0) loop
    select * into x from _demo_ex where key = p_keys[i];
    continue when not found;
    -- Not in the library yet back then, or skipped that day.
    continue when age > x.span or (p_routine is not null and demo_rand(p_seed || ':skip' || i) < 0.08);

    dur   := greatest(60, round(p_minutes[i] * 60 * (0.75 + 0.5 * demo_rand(p_seed || ':len' || i))));
    t     := t + make_interval(secs => dur);
    total := total + dur;

    -- Straight climb from bpm_start (first day) to bpm_now (today); some days a bit slower.
    bpm := case when x.bpm_start is not null then
             round(x.bpm_start + (x.bpm_now - x.bpm_start) * (1 - age::numeric / x.span)
                   - 5 * demo_rand(p_seed || ':bpm' || i))::int
           end;
    -- Speed tool: mostly sixteenths, some days triplets or sextuplets at the same notes per
    -- second (the climb above is in sixteenths, so the metronome goes ×4/n).
    pb := case when x.key = 'speed' and bpm is not null
            then (array[4, 4, 4, 3, 6])[1 + floor(5 * demo_rand(p_seed || ':sub' || i))::int] end;
    if pb is not null then bpm := round(bpm * 4.0 / pb)::int; end if;

    insert into practice_logs (user_id, exercise_id, session_id, duration_seconds, bpm_used, per_beat, rhythm_level, created_at)
    values (p_user, x.id, sess, dur, bpm, pb,
            -- Rhythm tool: the generator level goes up from 1 to 5 over the year.
            case when x.key = 'rhythm' and bpm is not null then
              least(5, 1 + floor(4 * (1 - age::numeric / x.span) + demo_rand(p_seed || ':lvl' || i)))::int
            end,
            t);
  end loop;

  if total = 0 then
    delete from practice_sessions where id = sess;
    return p_start;
  end if;

  total := total + 20 + floor(70 * demo_rand(p_seed || ':idle'))::int;
  update practice_sessions
     set ended_at = p_start + make_interval(secs => total), total_duration_seconds = total
   where id = sess;
  return p_start + make_interval(secs => total);
end;
$$;


-- ── The reset ────────────────────────────────────────────────────────────────

create or replace function public.reset_demo_data()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  demo         uuid;
  today        date := (now() at time zone 'utc')::date;
  -- Today counts once its sessions are over (the nightly run); by hand during the day, up to yesterday.
  last_day     date := case when (now() at time zone 'utc')::time >= time '22:00' then today else today - 1 end;
  days_back    constant int := 365;
  r_warmup     constant uuid := 'd0000002-0000-4000-8000-000000000001';
  r_tech       constant uuid := 'd0000002-0000-4000-8000-000000000002';
  r_music      constant uuid := 'd0000002-0000-4000-8000-000000000003';
  pieces       constant text[] := array['solo', 'blues', 'bends', 'triplets', 'sweep', 'sixteenths'];
  lunch_pieces constant text[] := array['blues', 'bends', 'tapping', 'triplets'];
  streak_len   int;
  d            date;
  seed         text;
  dow          int;
  routine      uuid;
  t            timestamptz;
  i1           int;
  i2           int;
  keys         text[];
  mins         int[];
begin
  select id into demo from auth.users where email = 'demo@riffroutine.com';
  if demo is null then
    raise notice 'reset_demo_data: there is no demo@riffroutine.com user';
    return;
  end if;

  -- ── 1. Wipe everything the account has ──────────────────────────────────────

  if to_regclass('public.rhythm_passes') is not null then
    delete from rhythm_passes where user_id = demo;
  end if;
  delete from tempo_goal_runs   where user_id = demo;
  delete from tempo_goals       where user_id = demo;
  delete from practice_logs     where user_id = demo;
  delete from practice_sessions where user_id = demo;
  delete from rotation_items    where user_id = demo;
  delete from routine_exercises where routine_id in (select id from routines where user_id = demo);
  delete from routines          where user_id = demo;
  delete from library_items     where user_id = demo;
  delete from exercises         where user_id = demo;

  -- ── 2. Library ──────────────────────────────────────────────────────────────
  -- span = days it has been in the library; bpm_start → bpm_now = tempo on its first day → today
  -- (null = practised without a tempo); bpm_goal = the user's goal.

  drop table if exists pg_temp._demo_ex;
  create temp table _demo_ex (
    key        text primary key,
    id         uuid,
    slug       text,
    title      text,
    notes      text,
    area       text,
    techniques text[],
    format     text,
    difficulty int,
    bpm_goal   int,
    bpm_start  int,
    bpm_now    int,
    span       int
  ) on commit drop;

  insert into _demo_ex (key, id, slug, title, notes, area, techniques, format, difficulty, bpm_goal, bpm_start, bpm_now, span) values
    -- Own exercises (fixed ids, so links to them keep working from one day to the next).
    ('chromatic', 'd0000001-0000-4000-8000-000000000001', null, 'Cromático 1-2-3-4',
      'Patrón 1-2-3-4 por todo el mástil con púa alterna estricta. Subir 4 BPM cuando salga limpio tres veces seguidas.',
      'technique', '{alternate_picking,synchronization}', 'warmup', 1, 120, 60, 112, 365),
    ('penta', 'd0000001-0000-4000-8000-000000000002', null, 'Pentatónica Am · caja 1',
      'Arriba y abajo en semicorcheas. Ojo con el cambio a la 3.ª cuerda.',
      'technique', '{alternate_picking}', 'exercise', 1, 140, 70, 118, 365),
    ('legato', 'd0000001-0000-4000-8000-000000000003', null, 'Legato 3 notas por cuerda',
      'Púa solo en la primera nota de cada cuerda. Todas las notas al mismo volumen.',
      'technique', '{legato}', 'exercise', 3, 120, 60, 96, 300),
    ('bends', 'd0000001-0000-4000-8000-000000000004', null, 'Bendings y vibrato afinados',
      'Comprobar el bending contra la nota de destino antes de añadir el vibrato.',
      'technique', '{bending,vibrato}', 'exercise', 2, null, null, null, 365),
    ('riff', 'd0000001-0000-4000-8000-000000000005', null, 'Riff de palm mute en Mi',
      'Todo púa abajo, palm mute justo y acento en el 1 y el 3.',
      'rhythm', '{downpicking,palm_muting}', 'riff', 2, 170, 110, 152, 240),
    ('blues', 'd0000001-0000-4000-8000-000000000006', null, 'Lick de blues en La',
      'Frase de cuatro compases en la caja 1, con bending de tono en la 3.ª cuerda.',
      'technique', '{bending,vibrato,slides}', 'lick', 3, 110, 70, 98, 200),
    ('solo', 'd0000001-0000-4000-8000-000000000007', null, 'Solo de mi tema original',
      'El solo final. El legato del compás 9 todavía cuesta.',
      'repertoire', '{bending,legato}', 'solo', 4, 132, 70, 116, 90),
    -- Catalog scores (the goal goes in library_items) and tools, found by slug.
    ('sixteenths', null, '4-notes-beat',    null, null, null, null, null, null, 140,   80,  112, 365),
    ('sweep',      null, '3-strings-sweep', null, null, null, null, null, null, 120,   60,   88, 180),
    ('tapping',    null, 'tapping-ex01',    null, null, null, null, null, null, 110,   60,   84,  60),
    ('triplets',   null, '3-notes-beat',    null, null, null, null, null, null, 130,   70,  104, 250),
    ('scales',     null, 'scales',          null, null, null, null, null, null, null,  70,  100, 365),
    ('speed',      null, 'speed',           null, null, null, null, null, null, null,  90,  128, 180),
    ('rhythm',     null, 'rhythm',          null, null, null, null, null, null, null,  60,   92, 365),
    ('ear',        null, 'earTraining',     null, null, null, null, null, null, null, null, null, 200),
    ('chords',     null, 'chords',          null, null, null, null, null, null, null, null, null, 365),
    ('improv',     null, 'improvisation',   null, null, null, null, null, null, null, null, null, 365);

  update _demo_ex x set id = e.id
    from exercises e
   where x.slug is not null and e.user_id is null and e.slug = x.slug;
  delete from _demo_ex where id is null;  -- catalog row not there: leave it out

  insert into exercises (id, user_id, title, notes, area, techniques, format, difficulty,
                         bpm_suggested, bpm_goal, is_system, kind, cover_url, created_at)
  select id, demo, title, notes, area, techniques, format, difficulty,
         bpm_start, bpm_goal, false, 'score', '', ((today - span - 2) + time '18:00') at time zone 'utc'
    from _demo_ex
   where slug is null;

  insert into library_items (user_id, exercise_id, bpm_goal, added_at)
  select demo, x.id, x.bpm_goal, ((today - x.span - 1) + time '18:00') at time zone 'utc'
    from _demo_ex x
    join exercises e on e.id = x.id
   where x.slug is not null and e.kind = 'score';

  insert into rotation_items (user_id, exercise_id, added_at)
  select demo, id, ((today - 55) + time '20:00') at time zone 'utc'
    from _demo_ex
   where key = any (lunch_pieces);

  -- ── 3. Routines ─────────────────────────────────────────────────────────────

  insert into routines (id, user_id, title, description, created_at) values
    (r_warmup, demo, 'Calentamiento diario',
      'Quince minutos para despertar las manos antes de tocar.',
      ((today - 368) + time '18:00') at time zone 'utc'),
    (r_tech, demo, 'Técnica: velocidad y precisión',
      'Semicorcheas, legato y sweep con metrónomo. Subir el tempo solo cuando salga limpio.',
      ((today - 367) + time '18:30') at time zone 'utc'),
    (r_music, demo, 'Ritmo, oído e improvisación',
      'Riff con palm mute, subdivisiones, oído, acordes y diez minutos improvisando sobre una base.',
      ((today - 366) + time '19:00') at time zone 'utc');

  drop table if exists pg_temp._demo_item;
  create temp table _demo_item (routine_id uuid, ord int, ex_key text, minutes int) on commit drop;
  insert into _demo_item values
    (r_warmup, 0, 'chromatic', 5), (r_warmup, 1, 'penta', 5), (r_warmup, 2, 'scales', 5),
    (r_tech, 0, 'chromatic', 4), (r_tech, 1, 'sixteenths', 8), (r_tech, 2, 'legato', 8),
    (r_tech, 3, 'speed', 6), (r_tech, 4, 'sweep', 7), (r_tech, 5, 'tapping', 6),
    (r_music, 0, 'riff', 7), (r_music, 1, 'rhythm', 6), (r_music, 2, 'ear', 5),
    (r_music, 3, 'chords', 6), (r_music, 4, 'improv', 10);
  delete from _demo_item i where not exists (select 1 from _demo_ex x where x.key = i.ex_key);

  insert into routine_exercises (routine_id, exercise_id, target_bpm, order_index, target_duration_seconds)
  select i.routine_id, x.id, (ceil(x.bpm_now / 5.0) * 5)::int,
         row_number() over (partition by i.routine_id order by i.ord) - 1, i.minutes * 60
    from _demo_item i
    join _demo_ex x on x.key = i.ex_key;

  -- ── 4. A year of practice ───────────────────────────────────────────────────

  streak_len := 7 + (last_day - date '2026-01-05') % 21;

  for age in reverse days_back - 1 .. 0 loop
    d    := last_day - age;
    seed := 'demo:' || d;
    dow  := extract(isodow from d)::int;

    -- Practised that day? The streak days always, the day before them never (so the streak
    -- shows exactly that), otherwise most days, more at weekends, and now and then a week off.
    continue when not case
      when age <  streak_len then true
      when age =  streak_len then false
      when demo_rand('week:' || date_trunc('week', d::timestamp)::date) < 0.1 then false
      else demo_rand(seed) < case when dow >= 6 then 0.8 else 0.6 end
    end;

    -- Some lunchtimes: ten minutes on a rotation piece.
    if demo_rand(seed || ':lunch') < 0.12 then
      perform demo_practice(demo, null,
        ((d + time '12:00') at time zone 'utc') + make_interval(mins => floor(60 * demo_rand(seed || ':lunch-at'))::int),
        array[lunch_pieces[1 + floor(4 * demo_rand(seed || ':lunch-piece'))::int]], array[10],
        seed || ':lunch');
    end if;

    -- Evenings from 17:00–20:20 UTC: the same calendar day in Europe and the Americas.
    t := ((d + time '17:00') at time zone 'utc') + make_interval(mins => floor(200 * demo_rand(seed || ':at'))::int);

    if demo_rand(seed || ':pieces') < (case when dow >= 6 then 0.6 else 0.25 end) then
      -- Repertoire day: two different pieces from the library instead of a routine, often
      -- starting with the current project (the solo).
      i1 := 1 + floor(6 * demo_rand(seed || ':piece1'))::int;
      i2 := (i1 + floor(5 * demo_rand(seed || ':piece2'))::int) % 6 + 1;
      keys := array[pieces[i1], pieces[i2]];
      if demo_rand(seed || ':project') < 0.5 and not 'solo' = any (keys) then
        keys[1] := 'solo';
      end if;
      perform demo_practice(demo, null, t, keys,
        array[12 + floor(10 * demo_rand(seed || ':len1'))::int, 12 + floor(10 * demo_rand(seed || ':len2'))::int],
        seed || ':pieces');
    else
      if demo_rand(seed || ':warmup') < 0.4 then
        select array_agg(ex_key order by ord), array_agg(minutes order by ord) into keys, mins
          from _demo_item where routine_id = r_warmup;
        t := demo_practice(demo, r_warmup, t, keys, mins, seed || ':warmup')
             + make_interval(mins => 2 + floor(8 * demo_rand(seed || ':break'))::int);
      end if;
      -- Technique on Mon/Wed/Fri, rhythm and ear on Tue/Thu, either one at weekends.
      routine := case
        when dow in (1, 3, 5) or (dow >= 6 and demo_rand(seed || ':which') < 0.5) then r_tech
        else r_music
      end;
      select array_agg(ex_key order by ord), array_agg(minutes order by ord) into keys, mins
        from _demo_item where routine_id = routine;
      perform demo_practice(demo, routine, t, keys, mins, seed || ':routine');
    end if;
  end loop;

  -- ── 5. Tempo goals, in line with the BPM in the logs ────────────────────────

  insert into tempo_goals (user_id, exercise_id, start_bpm, target_bpm, step_bpm, runs_required, mode,
                           current_bpm, clean_runs, created_at, updated_at, completed_at)
  select demo, x.id, g.start_bpm, g.target_bpm, g.step_bpm, 3, g.mode, g.current_bpm, g.clean_runs,
         ((today - g.created_age) + time '18:00') at time zone 'utc',
         coalesce(((today - g.done_age) + time '19:30') at time zone 'utc',
                  (select max(l.created_at) from practice_logs l where l.user_id = demo and l.exercise_id = x.id),
                  now()),
         ((today - g.done_age) + time '19:30') at time zone 'utc'
    from (values
      -- 90 → 140 in steps of 10, now at 110 with two clean runs out of three.
      ('sixteenths', 90, 140, 10, 'streak', 110, 2, 250, null::int),
      -- 75 → 120 in steps of 5, now at 95.
      ('legato',     75, 120,  5, 'total',   95, 1, 175, null),
      -- Reached 100 about eleven weeks ago.
      ('chromatic',  70, 100, 10, 'streak', 100, 3, 295, 80)
    ) as g(key, start_bpm, target_bpm, step_bpm, mode, current_bpm, clean_runs, created_age, done_age)
    join _demo_ex x on x.key = g.key;

  -- Two marked runs per practice of each goal while it was open, at that day's milestone.
  insert into tempo_goal_runs (goal_id, user_id, bpm, clean, created_at)
  select g.id, demo,
         least(g.target_bpm, g.start_bpm + g.step_bpm * (greatest(0, l.bpm_used - g.start_bpm) / g.step_bpm)),
         demo_rand(l.created_at::text || ':run' || n) < 0.65,
         l.created_at - make_interval(secs => 40 * (3 - n))
    from tempo_goals g
    join practice_logs l on l.user_id = demo and l.exercise_id = g.exercise_id and l.bpm_used is not null
                        and l.created_at between g.created_at and coalesce(g.completed_at, now())
    cross join generate_series(1, 2) as n
   where g.user_id = demo;

  -- ── 6. Evaluated passes of the last 75 days, accuracy improving ─────────────

  if to_regclass('public.rhythm_passes') is not null then
    with src as (
      select l.exercise_id, l.created_at, l.bpm_used, l.per_beat, x.key,
             today - (l.created_at at time zone 'utc')::date as age,
             l.created_at::text || x.key as seed
        from practice_logs l
        join _demo_ex x on x.id = l.exercise_id
       where l.user_id = demo and l.bpm_used is not null and x.key in ('riff', 'sixteenths', 'chromatic', 'speed')
    ), picked as (
      select s.*, n
        from src s
        cross join generate_series(1, 2) as n
       where s.age <= 75 and demo_rand(s.seed || ':pass' || n) < case n when 1 then 0.65 else 0.3 end
    ), scored as (
      select p.*,
             32 + 16 * floor(3 * demo_rand(p.seed || ':notes' || n))::int as total,
             floor(3 * demo_rand(p.seed || ':extra' || n))::int as extra,
             -- 64 % → 91 % over the period, ±6, the second pass of a practice a bit better.
             least(99, greatest(40, 64 + 27 * (1 - p.age / 75.0)
                                    + 12 * (demo_rand(p.seed || ':pct' || n) - 0.5) + 3 * (n - 1))) as target
        from picked p
    ), counted as (
      select s.*, least(s.total, round(s.target / 100 * (s.total + s.extra))::int) as hit
        from scored s
    ), passes as (
      select c.*,
             round(100.0 * c.hit / (c.total + c.extra))::int as pct,
             round((c.total - c.hit) * 0.45)::int as early,
             round((c.total - c.hit) * 0.35)::int as late
        from counted c
    )
    insert into rhythm_passes (user_id, exercise_id, created_at, source, per_beat, bpm, speed_pct, trainer_on,
                               strictness, pct, clean, total, hit, early, late, missed, wrong, extra,
                               mean_offset_ms, spread_ms)
    select demo, f.exercise_id, f.created_at - make_interval(secs => 45 * (3 - f.n)),
           case f.key when 'riff' then 'grid' else 'pattern' end,
           case f.key when 'riff' then null else coalesce(f.per_beat, 4) end,
           f.bpm_used, 100, false, 'standard',
           f.pct, f.pct >= 90,  -- clean at 90 % on standard (lib/rhythm.ts)
           f.total, f.hit, f.early, f.late, f.total - f.hit - f.early - f.late, 0, f.extra,
           round(((demo_rand(f.seed || ':offset' || f.n) - 0.5) * 24)::numeric, 1),
           round((48 - (f.target - 40) * 0.5 + 6 * demo_rand(f.seed || ':spread' || f.n))::numeric, 1)
      from passes f;
  end if;

  update profiles set is_demo = true where id = demo;
end;
$$;

-- Not callable from the app (PostgREST exposes public functions as RPCs).
revoke all on function public.demo_rand(text) from public, anon, authenticated;
revoke all on function public.demo_practice(uuid, uuid, timestamptz, text[], int[], text) from public, anon, authenticated;
revoke all on function public.reset_demo_data() from public, anon, authenticated;


-- ── Every night at 22:30 UTC ─────────────────────────────────────────────────
-- If this fails, enable pg_cron in the dashboard (Integrations → Cron) and run the rest again.

create extension if not exists pg_cron;

select cron.unschedule('reset-demo-data') where exists (select 1 from cron.job where jobname = 'reset-demo-data');
select cron.schedule('reset-demo-data', '30 22 * * *', $$select public.reset_demo_data()$$);

select public.reset_demo_data();
