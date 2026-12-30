-- Vicky 2026-12-30: bringing 2026 orders in from her sheet, with what was already received.
create or replace function public.import_mofs(import_rows jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r jsonb;
  mid uuid;
  cur public.mofs;
  new_sum numeric;
  vo_change numeric;
  vo_date date;
begin
  for r in select value from jsonb_array_elements(import_rows) loop
    if r ? 'id' then
      mid := (r ->> 'id')::uuid;
      select * into cur from public.mofs m where m.id = mid;
      if not found then
        raise exception 'MOF % could not be updated.', mid;
      end if;

      update public.mofs m set
        mof_no = case when r ? 'mof_no' then r ->> 'mof_no' else m.mof_no end,
        loa_date = case when r ? 'loa_date' then (r ->> 'loa_date')::date else m.loa_date end,
        salesperson_id = case when r ? 'salesperson_id' then (r ->> 'salesperson_id')::uuid else m.salesperson_id end,
        second_salesperson_id = case when r ? 'second_salesperson_id' then (r ->> 'second_salesperson_id')::uuid else m.second_salesperson_id end,
        company_name = case when r ? 'company_name' then r ->> 'company_name' else m.company_name end,
        project_name = case when r ? 'project_name' then r ->> 'project_name' else m.project_name end,
        loa_no = case when r ? 'loa_no' then r ->> 'loa_no' else m.loa_no end,
        quote_no = case when r ? 'quote_no' then r ->> 'quote_no' else m.quote_no end,
        site_address = case when r ? 'site_address' then r ->> 'site_address' else m.site_address end,
        customer_contact = case when r ? 'customer_contact' then r ->> 'customer_contact' else m.customer_contact end,
        accounts_contact = case when r ? 'accounts_contact' then r ->> 'accounts_contact' else m.accounts_contact end,
        scope = case when r ? 'scope' then r ->> 'scope' else m.scope end,
        installer_name = case when r ? 'installer_name' then r ->> 'installer_name' else m.installer_name end,
        retention_pct = case when r ? 'retention_pct' then (r ->> 'retention_pct')::numeric else m.retention_pct end,
        invoice_no = case when r ? 'invoice_no' then r ->> 'invoice_no' else m.invoice_no end,
        invoice_date = case when r ? 'invoice_date' then (r ->> 'invoice_date')::date else m.invoice_date end,
        commission_type = case when r ? 'commission_type' then r ->> 'commission_type' else m.commission_type end,
        delivery_date = case when r ? 'delivery_date' then (r ->> 'delivery_date')::date else m.delivery_date end,
        stage = case when r ? 'stage' then r ->> 'stage' else m.stage end,
        latest_update = case when r ? 'latest_update' then r ->> 'latest_update' else m.latest_update end
      where m.id = mid;
      if not found then
        raise exception 'Only the MD, Purchasing or HR & Accounts can change an MOF.'
          using errcode = '42501';
      end if;

      new_sum := coalesce((r ->> 'contract_sum')::numeric, cur.contract_sum);
      if round(new_sum, 2) <> cur.contract_sum then
        perform public.update_mof_total(mid, new_sum, cur.vo_amount, 'Imported');
      end if;
      vo_change := round(coalesce((r ->> 'vo_amount')::numeric, cur.vo_amount), 2)
        - cur.vo_amount;
      vo_date := current_date;
    else
      insert into public.mofs (mof_no, loa_date, salesperson_id, second_salesperson_id,
        company_name, project_name, loa_no, quote_no, site_address, customer_contact,
        accounts_contact, scope, installer_name, contract_sum, retention_pct,
        invoice_no, invoice_date, commission_type, delivery_date, stage, latest_update)
      values (
        r ->> 'mof_no',
        (r ->> 'loa_date')::date,
        (r ->> 'salesperson_id')::uuid,
        (r ->> 'second_salesperson_id')::uuid,
        r ->> 'company_name',
        r ->> 'project_name',
        r ->> 'loa_no',
        r ->> 'quote_no',
        r ->> 'site_address',
        r ->> 'customer_contact',
        r ->> 'accounts_contact',
        r ->> 'scope',
        r ->> 'installer_name',
        (r ->> 'contract_sum')::numeric,
        (r ->> 'retention_pct')::numeric,
        r ->> 'invoice_no',
        (r ->> 'invoice_date')::date,
        r ->> 'commission_type',
        (r ->> 'delivery_date')::date,
        r ->> 'stage',
        r ->> 'latest_update'
      )
      returning id into mid;
      vo_change := round(coalesce((r ->> 'vo_amount')::numeric, 0), 2);
      vo_date := (r ->> 'loa_date')::date;
    end if;

    if vo_change <> 0 then
      insert into public.mof_variation_orders (mof_id, vo_no, confirmed_on, amount, description)
      select mid, 'VO' || (count(*) + 1), vo_date, vo_change, 'Imported'
      from public.mof_variation_orders v
      where v.mof_id = mid;
    end if;

    if r ? 'lines' then
      delete from public.mof_lines l where l.mof_id = mid;
      insert into public.mof_lines (mof_id, product, product_code, stock_type, supplier, qty, unit,
    area_m2)
      select mid, line ->> 'product', line ->> 'product_code', line ->> 'stock_type', line ->> 'supplier',
        (line ->> 'qty')::numeric, line ->> 'unit', (line ->> 'area_m2')::numeric
      from jsonb_array_elements(r -> 'lines') as line;
    end if;

    if r ? 'cost' then
      update public.mof_costs c set cost = (r ->> 'cost')::numeric where c.mof_id = mid;
      if not found then
        insert into public.mof_costs (mof_id, cost) values (mid, (r ->> 'cost')::numeric);
      end if;
    end if;

    -- "received" (MD and HR & Accounts, by RLS) records what was paid before the order came into
    -- the app, once: an order that already has payments keeps them.
    if r ? 'received'
      and not exists (select 1 from public.payments p where p.mof_id = mid) then
      insert into public.payments (mof_id, amount, received_on, note)
      values (mid, (r ->> 'received')::numeric,
        least(coalesce((r ->> 'invoice_date')::date, (r ->> 'loa_date')::date),
          (now() at time zone 'Asia/Kuala_Lumpur')::date),
        'Received up to this import');
    end if;
  end loop;
end;
$$;
