-- Anyone may report to the Managing Director, a director or someone in Purchasing (Vicky,
-- 2026-12-27). Leave of someone who reports to the MD is not sent to the MD twice. No saved
-- reporting line changes.
create or replace function public.check_reports_to()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reports_to is not null and not exists (
    select 1 from public.profiles
    where id = new.reports_to and job_role in ('md', 'director', 'bd', 'support')
  ) then
    raise exception 'This person cannot report to the one chosen.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function public.add_leave_approval_steps()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  applicant public.profiles;
  lead public.profiles;
begin
  select * into applicant from public.profiles where id = new.person_id;
  select * into lead from public.profiles where id = applicant.reports_to and active;

  if lead.id is not null
    and lead.job_role <> 'md'
    and (applicant.job_role = 'sales'
      or (lead.job_role = 'support'
        and applicant.job_role not in ('md', 'director', 'bd')))
  then
    insert into public.leave_approval_steps (request_id, position, approver_id)
    values (new.id, 1, lead.id);
    insert into public.leave_approval_steps (request_id, position, approver_role)
    values (new.id, 2, 'md');
  elsif applicant.job_role in ('bd', 'site') then
    insert into public.leave_approval_steps (request_id, position, approver_role)
    values (new.id, 1, 'director'), (new.id, 2, 'md');
  elsif applicant.job_role = 'md' then
    insert into public.leave_approval_steps (request_id, position, approver_role)
    values (new.id, 1, 'director');
  else
    insert into public.leave_approval_steps (request_id, position, approver_role)
    values (new.id, 1, 'md');
  end if;
  return null;
end;
$$;
