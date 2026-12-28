-- Sales support prepares DOs: the items, and the delivery details that used to need the MOF.

-- The items on a DO.
create policy "delivery order lines: sales support add"
  on public.delivery_order_lines for insert to authenticated
  with check ((select public.has_job_role('ssup')));
create policy "delivery order lines: sales support edit"
  on public.delivery_order_lines for update to authenticated
  using ((select public.has_job_role('ssup')))
  with check ((select public.has_job_role('ssup')));
create policy "delivery order lines: sales support remove"
  on public.delivery_order_lines for delete to authenticated
  using ((select public.has_job_role('ssup')));

-- Saving the items rewrites the DO's one-line summary; nothing else on the DO is theirs.
create policy "delivery orders: sales support summary"
  on public.delivery_orders for update to authenticated
  using ((select public.has_job_role('ssup')))
  with check ((select public.has_job_role('ssup')));

create function public.guard_sales_support_do()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select public.has_job_role('ssup'))
    and (to_jsonb(new) - 'items') is distinct from (to_jsonb(old) - 'items') then
    raise exception 'Sales support can only change the items on a DO.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_sales_support_do() from public, anon, authenticated;

create trigger guard_sales_support_do
  before update on public.delivery_orders
  for each row execute function public.guard_sales_support_do();

-- Security definer: only these fields of the MOF and the customer's address can change here,
-- whatever else the caller may edit.
create function public.save_delivery_details(
  p_job_id uuid,
  p_bill_address text,
  p_site_contact_name text,
  p_site_contact_mobile text,
  p_office_pic_id uuid,
  p_client_po text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mof_id uuid;
  v_company_id uuid;
begin
  if not (select public.is_active())
    or not (select public.has_job_role('md', 'director', 'support', 'ssup')) then
    raise exception 'You cannot prepare a DO.' using errcode = '42501';
  end if;

  select o.mof_id, c.company_id into v_mof_id, v_company_id
  from public.delivery_orders o
  join public.mofs m on m.id = o.mof_id
  left join public.projects p on p.id = m.project_id
  left join public.contacts c on c.id = p.contact_id
  where o.job_id = p_job_id;
  if v_mof_id is null then
    raise exception 'DO not found.' using errcode = 'P0002';
  end if;

  update public.mofs set
    site_contact_name = nullif(btrim(p_site_contact_name), ''),
    site_contact_mobile = nullif(btrim(p_site_contact_mobile), ''),
    office_pic_id = p_office_pic_id,
    loa_no = nullif(btrim(p_client_po), '')
  where id = v_mof_id;

  -- A blank box leaves the saved address alone.
  if v_company_id is not null and nullif(btrim(p_bill_address), '') is not null then
    update public.companies set address = btrim(p_bill_address) where id = v_company_id;
  end if;

  return v_mof_id;
end;
$$;

revoke execute on function public.save_delivery_details(uuid, text, text, text, uuid, text)
  from public, anon;
grant execute on function public.save_delivery_details(uuid, text, text, text, uuid, text)
  to authenticated;
