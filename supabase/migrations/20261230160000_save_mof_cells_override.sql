-- Vicky 2026-12-30: MOF no., money received and a one-product MOF's quantity can be typed too; what is typed replaces what was keyed before.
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
      customer_contact = case when r ? 'customer_contact' then posted.customer_contact
        else m.customer_contact end,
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
