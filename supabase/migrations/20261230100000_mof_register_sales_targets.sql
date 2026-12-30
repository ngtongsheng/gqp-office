-- Vicky 2026-12-30: Purchasing sees "Sales by salesperson" on the MOF register, like the MD and
-- HR & Accounts, so it needs each person's name and this year's sales target. Directors get
-- their own team. Everyone else, Sales support included, gets no rows.
create function public.mof_sales_targets()
returns table (id uuid, full_name text, yearly_target numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.yearly_target
  from public.profiles p
  where (select public.has_job_role('md', 'accounts', 'support'))
    or ((select public.has_job_role('director')) and public.in_my_team(p.id));
$$;

revoke execute on function public.mof_sales_targets() from public, anon;
grant execute on function public.mof_sales_targets() to authenticated;
