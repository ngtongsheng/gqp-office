-- "Others can report to them" (Vicky, 2026-12-27): a tick in People lets anyone, such as a
-- salesperson, have people report to them. Their part is approving leave first, before the MD; they
-- see no customers, sales or reports of those people. No saved reporting line changes.
alter table public.profiles add column takes_reports boolean not null default false;

grant update (takes_reports) on table public.profiles to authenticated;

create or replace function public.check_reports_to()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reports_to is not null and not exists (
    select 1 from public.profiles
    where id = new.reports_to
      and (job_role in ('md', 'director', 'bd', 'support') or takes_reports)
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
      or ((lead.job_role = 'support'
          or (lead.takes_reports and lead.job_role not in ('director', 'bd')))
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

-- Despite its name, also covers the ticked leads: whoever approves first needs the leave balance.
create or replace function public.reports_to_me_in_purchasing(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active()
    and (public.has_job_role('support') or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.takes_reports
    ))
    and exists (
      select 1 from public.profiles p
      where p.id = person and p.reports_to = (select auth.uid())
    );
$$;
