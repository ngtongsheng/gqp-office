-- Vicky 2026-12-31: delete a whole company (people resigned or left the industry). Same rules as
-- delete_customer: admins only, and not while anyone there has a project or handover record.
create function public.delete_company(company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  contact uuid;
begin
  if not (public.is_active() and public.is_admin()) then
    raise exception 'Only an admin can delete a company.' using errcode = '42501';
  end if;
  for contact in
    select c.id from public.contacts c where c.company_id = company
  loop
    -- Takes the company with its last person; one failure undoes the whole delete.
    perform public.delete_customer(contact);
  end loop;
  delete from public.companies c where c.id = company;
end;
$$;

revoke execute on function public.delete_company(uuid) from public, anon;
grant execute on function public.delete_company(uuid) to authenticated;
