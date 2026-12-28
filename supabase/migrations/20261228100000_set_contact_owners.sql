-- "Salesperson" on a customer's Edit (Vicky, 2026-12-28): the MD or a Sales Director chooses up to
-- two. Security invoker, so the contact_owners policies decide who may; one call, so a refusal
-- leaves the old salespeople in place.
create function public.set_contact_owners(contact uuid, owners uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.has_job_role('md', 'director') then
    raise exception 'Only the MD or the Sales Director can change the salesperson.'
      using errcode = '42501';
  end if;
  delete from public.contact_owners o where o.contact_id = contact;
  insert into public.contact_owners (contact_id, profile_id)
  select contact, chosen.id from (select distinct unnest(owners) as id) as chosen;
end;
$$;

revoke execute on function public.set_contact_owners(uuid, uuid[]) from public, anon;
grant execute on function public.set_contact_owners(uuid, uuid[]) to authenticated;
