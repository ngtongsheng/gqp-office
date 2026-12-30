-- Vicky 2026-12-30: the Full register shows customer name and customer contact apart, and both
-- can be typed or pasted.
create or replace function public.save_mof_cells(rows jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r jsonb;
  posted public.mofs;
  saved public.mofs;
  old_cost numeric;
  new_cost numeric;
  new_contract numeric;
  cost_changes boolean;
  paid numeric;
  new_paid numeric;
  line public.mof_lines;
  line_changes boolean;
  new_qty numeric;
begin
  for r in select * from jsonb_array_elements(save_mof_cells.rows) loop
    posted := jsonb_populate_record(null::public.mofs, r);
    select * into saved from public.mofs m where m.id = posted.id;
    if not found then
      raise exception 'MOF not found.' using errcode = 'P0002';
    end if;

    new_cost := (r ->> 'cost')::numeric;
    old_cost := null;
    if r ? 'cost' then
      select c.cost into old_cost from public.mof_costs c where c.mof_id = saved.id;
    end if;
    cost_changes := r ? 'cost' and new_cost is distinct from old_cost;
    new_contract := case when r ? 'total'
      then round((r ->> 'total')::numeric - saved.vo_amount, 2)
      else saved.contract_sum end;

    new_paid := round((r ->> 'received')::numeric, 2);
    if new_paid is not null and not (select public.has_job_role('md', 'accounts')) then
      raise exception 'You can''t record money received.' using errcode = '42501';
    end if;

    line_changes := r ? 'qty';
    if line_changes then
      if (select count(*) from public.mof_lines l where l.mof_id = saved.id) <> 1 then
        raise exception 'Open % to change its quantity.', saved.mof_no using errcode = '22023';
      end if;
      select * into line from public.mof_lines l where l.mof_id = saved.id;
    end if;

    if saved.site_stage = 'completed' and (
      line_changes
      or cost_changes
      or new_contract <> saved.contract_sum
      or (r ? 'installer_name' and posted.installer_name is distinct from saved.installer_name)
      or (r ? 'loa_date' and posted.loa_date is distinct from saved.loa_date)
      or (r ? 'salesperson_id' and posted.salesperson_id is distinct from saved.salesperson_id)
      or (r ? 'scope' and posted.scope is distinct from saved.scope)
    ) then
      raise exception
        '% is completed. Open the MOF to change its amount, date, salesperson, scope, installer, cost or quantity, with a reason.',
        saved.mof_no using errcode = '22023';
    end if;

    -- A lower amount replaces the payments keyed before; it goes first so the invoice
    -- amount can come down in the same save.
    if new_paid is not null then
      select coalesce(sum(p.amount), 0) into paid from public.payments p
      where p.mof_id = saved.id;
      if new_paid < paid then
        delete from public.payments p where p.mof_id = saved.id;
        paid := 0;
      end if;
    end if;

    update public.mofs m set
      mof_no = case when r ? 'mof_no' then posted.mof_no else m.mof_no end,
      loa_date = case when r ? 'loa_date' then posted.loa_date else m.loa_date end,
      salesperson_id = case when r ? 'salesperson_id' then posted.salesperson_id
        else m.salesperson_id end,
      company_name = case when r ? 'company_name' then posted.company_name
        else m.company_name end,
      project_name = case when r ? 'project_name' then posted.project_name
        else m.project_name end,
      scope = case when r ? 'scope' then posted.scope else m.scope end,
      invoice_no = case when r ? 'invoice_no' then posted.invoice_no else m.invoice_no end,
      invoice_date = case when r ? 'invoice_date' then posted.invoice_date
        else m.invoice_date end,
      stage = case when r ? 'stage' then posted.stage else m.stage end,
      installer_name = case when r ? 'installer_name' then posted.installer_name
        else m.installer_name end,
      delivery_date = case when r ? 'delivery_date' then posted.delivery_date
        else m.delivery_date end,
      latest_update = case when r ? 'latest_update' then posted.latest_update
        else m.latest_update end,
      retention_pct = case when r ? 'retention_pct' then posted.retention_pct
        else m.retention_pct end,
      customer_name = case when r ? 'customer_name' then posted.customer_name
        else m.customer_name end,
      customer_mobile = case when r ? 'customer_mobile' then posted.customer_mobile
        else m.customer_mobile end,
      -- A typed contact replaces the old one-line contact.
      customer_contact = case when r ? 'customer_mobile' then null else m.customer_contact end,
      accounts_contact = case when r ? 'accounts_contact' then posted.accounts_contact
        else m.accounts_contact end
    where m.id = saved.id;
    if not found then
      raise exception 'You can''t change this MOF.' using errcode = '42501';
    end if;

    if new_contract <> saved.contract_sum then
      perform public.update_mof_total(saved.id, new_contract, saved.vo_amount,
        'Changed in the Full register');
    end if;

    if new_paid is not null and new_paid > paid then
      insert into public.payments (mof_id, amount, received_on, note)
      values (saved.id, new_paid - paid, (now() at time zone 'Asia/Kuala_Lumpur')::date,
        'Typed in the Full register');
    end if;

    if line_changes then
      new_qty := coalesce((r ->> 'qty')::numeric, 0);
      update public.mof_lines l set
        qty = new_qty,
        area_m2 = case l.unit
          when 'm2' then new_qty
          when 'sqft' then round(new_qty / 10.764, 2)
          else l.area_m2 end
      where l.id = line.id;
      insert into public.mof_changes (mof_id, field, old_value, new_value)
      values (saved.id, 'lines', concat_ws(' ', line.product, line.qty),
        concat_ws(' ', line.product, new_qty));
    end if;

    if cost_changes then
      update public.mof_costs c set cost = new_cost where c.mof_id = saved.id;
      if not found then
        insert into public.mof_costs (mof_id, cost) values (saved.id, new_cost);
      end if;
    end if;

    insert into public.mof_changes (mof_id, field, old_value, new_value)
    select saved.id, h.field, h.old_value, h.new_value
    from (values
      ('cost', old_cost::text, new_cost::text, cost_changes),
      ('installer_name', saved.installer_name, posted.installer_name, r ? 'installer_name'),
      ('loa_date', saved.loa_date::text, posted.loa_date::text, r ? 'loa_date'),
      ('salesperson_id', saved.salesperson_id::text, posted.salesperson_id::text,
        r ? 'salesperson_id'),
      ('scope', saved.scope, posted.scope, r ? 'scope')
    ) as h(field, old_value, new_value, sent)
    where h.sent and h.old_value is distinct from h.new_value;
  end loop;
end;
$$;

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
        customer_name = case when r ? 'customer_name' then r ->> 'customer_name' else m.customer_name end,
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
        customer_name,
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
        r ->> 'customer_name',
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
