-- A new company's address can be keyed in with its first customer, so every DO of theirs has it.
create or replace function public.save_contact(
  contact_id uuid,
  contact jsonb,
  company jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  posted public.contacts;
  posted_company public.companies;
  cid uuid := save_contact.contact_id;
  company_ref uuid;
begin
  posted := jsonb_populate_record(null::public.contacts, save_contact.contact);
  company_ref := posted.company_id;

  if jsonb_typeof(save_contact.company) = 'object' then
    posted_company := jsonb_populate_record(null::public.companies, save_contact.company);
    if save_contact.company ? 'name' then
      insert into public.companies (name, company_type, rating, address)
      values (posted_company.name, posted_company.company_type, posted_company.rating,
        posted_company.address)
      returning id into company_ref;
    else
      update public.companies set rating = posted_company.rating where id = company_ref;
      if not found then
        raise exception 'Only the MD or the Sales Director can change a company''s rating.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if cid is null then
    insert into public.contacts (company_id, name, mobile, title, account_type,
      passed_by, notes)
    values (company_ref, posted.name, posted.mobile, posted.title,
      posted.account_type, posted.passed_by, posted.notes)
    returning id into cid;
  else
    update public.contacts c set
      company_id = company_ref,
      name = posted.name,
      mobile = posted.mobile,
      title = posted.title,
      account_type = posted.account_type,
      passed_by = posted.passed_by,
      notes = posted.notes
    where c.id = cid;
    if not found then
      raise exception 'Only the owners, the MD or the Sales Director can change this customer.'
        using errcode = '42501';
    end if;
  end if;

  return cid;
end;
$$;
