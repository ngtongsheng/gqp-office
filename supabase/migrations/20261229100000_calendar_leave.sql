-- Vicky: the calendar shows everyone who is on leave. Security definer, because leave is
-- otherwise private; this returns only who and which day, never the type, reason or slip.
-- The days are the ones leave counts: no holidays or Sundays, and Saturdays for site only.

create function public.calendar_leave(p_from date, p_to date)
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
    and extract(isodow from d.day) <= case when p.job_role = 'site' then 6 else 5 end
    and not exists (select 1 from public.public_holidays h where h.day = d.day::date);
$$;

revoke execute on function public.calendar_leave(date, date) from public, anon;
grant execute on function public.calendar_leave(date, date) to authenticated;
