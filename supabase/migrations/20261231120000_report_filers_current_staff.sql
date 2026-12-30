-- Vicky 2026-12-30: people who have left are off Team reports. Their saved reports stay.
create or replace function public.report_filers()
returns table (id uuid, full_name text, job_role text)
language sql
stable
security definer
set search_path = ''
as $$
  select id, full_name, job_role
  from public.profiles
  where active
    and (
      (job_role in ('sales', 'site', 'bd') and public.has_job_role('md', 'accounts'))
      or (job_role = 'site' and public.has_job_role('director'))
      or (job_role = 'sales' and public.has_job_role('director', 'bd') and public.in_my_team(id))
    );
$$;
