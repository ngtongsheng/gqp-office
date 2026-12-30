-- Vicky 2026-12-30: only the MD and HR & Accounts review the MOF summary and its targets.
create or replace function public.mof_sales_targets()
returns table (id uuid, full_name text, yearly_target numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.yearly_target
  from public.profiles p
  where (select public.has_job_role('md', 'accounts'));
$$;
