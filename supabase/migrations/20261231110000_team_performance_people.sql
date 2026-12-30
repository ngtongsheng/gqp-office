-- Vicky 2026-12-30: a director opens Sales Performance for their own team, themself included.
-- They can't read other people's profiles, so this hands them their team's targets only.
create function public.team_performance_people()
returns table (
  id uuid,
  full_name text,
  yearly_target numeric,
  job_role text,
  reports_to uuid,
  joined_on date,
  left_on date
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.yearly_target, p.job_role, p.reports_to, p.joined_on, p.left_on
  from public.profiles p
  where (select public.is_active())
    and (select public.has_job_role('director', 'bd'))
    and p.id = any ((select public.my_team())::uuid[]);
$$;

revoke execute on function public.team_performance_people() from public, anon;
grant execute on function public.team_performance_people() to authenticated;
