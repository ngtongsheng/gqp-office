-- Vicky 2026-12-30: on the calendar a director sees their own team and the site team only, not
-- the other director's. Everyone else still sees everybody.
create or replace function public.team_diary(p_from timestamptz, p_to timestamptz)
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
  select a.id, a.owner_id, a.type, ''::text, a.starts_at, a.status, ''::text, co.name
  from public.activities a
  join public.profiles p on p.id = a.owner_id
  join public.contacts c on c.id = a.contact_id
  join public.companies co on co.id = c.company_id
  where (select public.has_job_role('director', 'bd'))
    and p.job_role <> 'md'
    and (p.id = any ((select public.my_team())::uuid[]) or p.job_role = 'site')
    and a.starts_at >= p_from
    and a.starts_at < p_to
  order by a.starts_at;
$$;

create or replace function public.calendar_people()
returns table (id uuid, job_role text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.job_role
  from public.profiles p
  where (select public.is_active())
    and p.active
    and p.job_role in ('md', 'director', 'bd', 'sales', 'site')
    and (
      not (select public.has_job_role('director', 'bd'))
      or p.id = any ((select public.my_team())::uuid[])
      or p.job_role = 'site'
    );
$$;

create or replace function public.calendar_leave(p_from date, p_to date)
returns table (person_id uuid, day date, half_day text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.person_id, d.day::date, r.half_day
  from public.leave_requests r
  join public.profiles p on p.id = r.person_id
  cross join lateral generate_series(
    greatest(r.starts_on, p_from)::timestamp,
    least(r.ends_on, p_to)::timestamp,
    interval '1 day'
  ) as d (day)
  where (select public.is_active())
    and r.status = 'approved'
    and p.job_role <> 'md'
    and (
      not (select public.has_job_role('director', 'bd'))
      or p.id = any ((select public.my_team())::uuid[])
      or p.job_role = 'site'
    )
    and extract(isodow from d.day) <= case when p.job_role = 'site' then 6 else 5 end
    and not exists (select 1 from public.public_holidays h where h.day = d.day::date);
$$;
