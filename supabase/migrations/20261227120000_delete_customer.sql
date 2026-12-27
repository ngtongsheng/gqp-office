-- Deleting a customer added by mistake or for testing (Vicky, 2026-12-27). Admins only, and only
-- while the customer has no project and no handover record. Their visits and calls, owners and
-- ownership requests go with them, and so does a company left with no contacts.
create function public.delete_customer(contact uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  company uuid;
begin
  if not (public.is_active() and public.is_admin()) then
    raise exception 'Only an admin can delete a customer.' using errcode = '42501';
  end if;
  if exists (select 1 from public.projects p where p.contact_id = contact)
    or exists (select 1 from public.handover_items h where h.contact_id = contact)
  then
    raise exception 'This customer has records.' using errcode = 'foreign_key_violation';
  end if;

  delete from public.activities a where a.contact_id = contact;
  delete from public.ownership_requests r where r.contact_id = contact;
  delete from public.contact_owners o where o.contact_id = contact;
  delete from public.contacts c where c.id = contact returning c.company_id into company;
  delete from public.companies c
    where c.id = company
      and not exists (select 1 from public.contacts k where k.company_id = company);
end;
$$;

revoke execute on function public.delete_customer(uuid) from public, anon;
grant execute on function public.delete_customer(uuid) to authenticated;
