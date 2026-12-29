-- Vicky: the Add company form keys in the company once, then everyone there. New company
-- details: postcode, city, state, and how two salespeople share. Additive only.

alter table public.companies
  add column postcode text check (postcode ~ '^\d{5}$'),
  add column city text check (char_length(city) <= 100),
  add column state text check (char_length(state) <= 40),
  add column share_mode text check (share_mode in ('product', 'project', 'both'));

grant insert (postcode, city, state, share_mode), update (postcode, city, state, share_mode)
  on table public.companies to authenticated;

-- One call, one transaction: the company and all its people are saved, or none of them.
-- Security invoker, so the usual row rules and guards decide who may. `owners` is null when
-- the creator stays the salesperson.
create function public.add_company(company jsonb, people jsonb, owners uuid[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  posted public.companies;
  company_ref uuid;
  person record;
  contact_ref uuid;
begin
  posted := jsonb_populate_record(null::public.companies, add_company.company);
  insert into public.companies (name, company_type, rating, account_type, passed_by,
    address, postcode, city, state, share_mode, notes)
  values (posted.name, posted.company_type, posted.rating, posted.account_type,
    posted.passed_by, posted.address, posted.postcode, posted.city, posted.state,
    posted.share_mode, posted.notes)
  returning id into company_ref;

  for person in
    select * from jsonb_to_recordset(add_company.people)
      as p (name text, mobile text, title text)
  loop
    insert into public.contacts (company_id, name, mobile, title, account_type, passed_by)
    values (company_ref, person.name, person.mobile, person.title,
      coalesce(posted.account_type, 'own'), posted.passed_by)
    returning id into contact_ref;
    if add_company.owners is not null then
      perform public.set_contact_owners(contact_ref, add_company.owners);
    end if;
  end loop;

  return company_ref;
end;
$$;

revoke execute on function public.add_company(jsonb, jsonb, uuid[]) from public, anon;
grant execute on function public.add_company(jsonb, jsonb, uuid[]) to authenticated;
