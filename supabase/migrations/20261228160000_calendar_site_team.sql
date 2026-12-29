-- The team's week on the calendar: each director sees their own team and the site team.
-- Security definer, because staff cannot read other profiles and a director's row access
-- stops at their own team. Nothing stored changes.

create function public.calendar_people()
returns table (id uuid, job_role text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.job_role
  from public.profiles p
  where (select public.has_job_role('md', 'director', 'bd', 'accounts'))
    and p.active
    and p.job_role in ('md', 'director', 'bd', 'sales', 'site');
$$;

-- Only what the calendar shows: no customer id, so it does not open the customer.
create function public.site_diary(p_from timestamptz, p_to timestamptz)
returns table (
  id uuid,
  owner_id uuid,
  type text,
  purpose text,
  starts_at timestamptz,
  status text,
  contact_name text,
  company_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.owner_id, a.type, a.purpose, a.starts_at, a.status, c.name, co.name
  from public.activities a
  join public.profiles p on p.id = a.owner_id
  join public.contacts c on c.id = a.contact_id
  join public.companies co on co.id = c.company_id
  where (select public.has_job_role('director', 'bd'))
    and p.job_role = 'site'
    and a.starts_at >= p_from
    and a.starts_at < p_to
  order by a.starts_at;
$$;

revoke execute on function public.calendar_people() from public, anon;
revoke execute on function public.site_diary(timestamptz, timestamptz) from public, anon;
grant execute on function public.calendar_people() to authenticated;
grant execute on function public.site_diary(timestamptz, timestamptz) to authenticated;
