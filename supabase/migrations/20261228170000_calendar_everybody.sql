-- Vicky: everybody sees the whole team's week. Everyone but the directors already reads all
-- appointments, so the directors' fill-in now covers all of them, not the site team's only.
-- It still returns no customer id, and no purpose or contact beyond what the week shows.

alter function public.site_diary(timestamptz, timestamptz) rename to team_diary;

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
    and a.starts_at >= p_from
    and a.starts_at < p_to
  order by a.starts_at;
$$;

-- The names across the top, for everyone who is still with the company.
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
    and p.job_role in ('md', 'director', 'bd', 'sales', 'site');
$$;
