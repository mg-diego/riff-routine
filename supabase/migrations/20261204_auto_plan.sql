-- Automatic plan: the generated plan is saved as one special routine per user ("Today's plan"),
-- overwritten each time a new plan is generated, so it is practised with the normal routine flow
-- without filling the routine list. 'custom' = every routine the user makes.
--
-- Run once, in the Supabase SQL editor. Without it the plan page still generates plans
-- but can't start or save them (it says the migration is missing).

alter table public.routines
  add column if not exists kind text not null default 'custom';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'routines_kind_check') then
    alter table public.routines add constraint routines_kind_check check (kind in ('custom', 'plan'));
  end if;
end $$;

-- One plan routine per user.
create unique index if not exists routines_one_plan_per_user
  on public.routines (user_id)
  where kind = 'plan';
