-- The sign-up funnel for the admin panel (docs/primera-experiencia.md, "Medición").
-- One call returns it already counted: no user's events leave the database. Admins only.
--
-- Per channel (utm_source, else the referring site, else "direct"), for sign-ups since `since`:
--   signups · answered the welcome (or skipped it) · first play in the guided session ·
--   an evaluated pass with a result · activated (a pass or the closing screen within 24 h) ·
--   3 different days with a saved session in their first 7 days (only counted once 7 days have passed).
-- Per audio setup chosen at the welcome: how many got a real result, and how many only got
-- "I couldn't hear you" (too few notes or under 40 %). That answers whether the laptop mic works.
-- Demo accounts are left out.

create or replace function public.admin_funnel(since timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;

  with s as (
    select distinct on (e.user_id)
      e.user_id,
      e.created_at as signed_up,
      lower(coalesce(nullif(e.props->>'utm_source', ''), nullif(e.props->>'referrer', ''), 'direct')) as channel,
      coalesce(e.props->>'method', 'email') as method
    from public.app_events e
    join public.profiles p on p.id = e.user_id and not coalesce(p.is_demo, false)
    where e.name = 'signup' and (since is null or e.created_at >= since)
    order by e.user_id, e.created_at
  ),
  f as (
    select
      s.*,
      exists (select 1 from public.app_events e where e.user_id = s.user_id and e.name in ('welcome_answered', 'welcome_skipped')) as answered,
      exists (select 1 from public.app_events e where e.user_id = s.user_id and e.name = 'first_play') as played,
      exists (select 1 from public.app_events e where e.user_id = s.user_id and e.name = 'first_pass' and e.props->>'kind' = 'result') as evaluated,
      exists (select 1 from public.app_events e where e.user_id = s.user_id and e.name = 'first_pass' and e.props->>'kind' in ('tooFew', 'low')) as unheard,
      exists (select 1 from public.app_events e where e.user_id = s.user_id
                and e.name in ('first_pass', 'first_session_done') and e.created_at < s.signed_up + interval '24 hours') as activated,
      s.signed_up < now() - interval '7 days' as week_over,
      (select count(distinct (ps.started_at at time zone 'UTC')::date)
         from public.practice_sessions ps
        where ps.user_id = s.user_id and ps.total_duration_seconds > 0
          and ps.started_at < s.signed_up + interval '7 days') >= 3 as week1,
      (select coalesce(e.props->>'audio', 'unanswered')
         from public.app_events e
        where e.user_id = s.user_id and e.name = 'welcome_answered'
        order by e.created_at limit 1) as audio,
      (select max((e.props->>'pct')::int)
         from public.app_events e
        where e.user_id = s.user_id and e.name = 'first_pass' and e.props->>'kind' = 'result') as best_pct
    from s
  )
  select jsonb_build_object(
    'channels', coalesce((
      select jsonb_agg(c order by c.signups desc, c.channel)
      from (
        select channel,
               count(*)::int as signups,
               count(*) filter (where method = 'google')::int as google,
               count(*) filter (where answered)::int as answered,
               count(*) filter (where played)::int as played,
               count(*) filter (where evaluated)::int as evaluated,
               count(*) filter (where activated)::int as activated,
               count(*) filter (where week_over)::int as week_over,
               count(*) filter (where week_over and week1)::int as week1
        from f group by channel
      ) c), '[]'::jsonb),
    'audio', coalesce((
      select jsonb_agg(a order by a.users desc)
      from (
        select coalesce(audio, 'skipped') as audio,
               count(*)::int as users,
               count(*) filter (where evaluated)::int as evaluated,
               count(*) filter (where unheard and not evaluated)::int as unheard,
               round(avg(best_pct))::int as avg_best_pct
        from f group by coalesce(audio, 'skipped')
      ) a), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_funnel(timestamptz) from public;
grant execute on function public.admin_funnel(timestamptz) to authenticated;

notify pgrst, 'reload schema';
