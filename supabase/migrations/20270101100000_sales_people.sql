-- Vicky 2027-01-01: the salesperson filter on Customers lists only sales people who are still here,
-- not those who have left, office staff or the site team. Names elsewhere still come from
-- team_directory(), so old records keep showing who they belonged to.
create function public.sales_people()
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name
  from public.profiles p
  where (select public.is_active())
    and p.active
    and p.job_role in ('md', 'director', 'bd', 'sales');
$$;

revoke execute on function public.sales_people() from public, anon;
grant execute on function public.sales_people() to authenticated;
