-- Vicky 2026-12-30: type straight into the Full register. `rows` holds only the changed cells, each
-- {id, <column>: value}; a key that is absent keeps its value. Runs as the person saving, so the
-- register's row-level security applies. Installer and cost changes are recorded in mof_changes;
-- on a completed job they need a reason, so they are made inside the MOF.
create function public.save_mof_cells(rows jsonb)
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
  installer_changes boolean;
  cost_changes boolean;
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
    installer_changes :=
      r ? 'installer_name' and posted.installer_name is distinct from saved.installer_name;
    cost_changes := r ? 'cost' and new_cost is distinct from old_cost;

    if saved.site_stage = 'completed' and (installer_changes or cost_changes) then
      raise exception '% is completed. Open the MOF to change installer or cost, with a reason.',
        saved.mof_no using errcode = '22023';
    end if;

    update public.mofs m set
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

    if cost_changes then
      update public.mof_costs c set cost = new_cost where c.mof_id = saved.id;
      if not found then
        insert into public.mof_costs (mof_id, cost) values (saved.id, new_cost);
      end if;
      insert into public.mof_changes (mof_id, field, old_value, new_value)
      values (saved.id, 'cost', old_cost::text, new_cost::text);
    end if;
    if installer_changes then
      insert into public.mof_changes (mof_id, field, old_value, new_value)
      values (saved.id, 'installer_name', saved.installer_name, posted.installer_name);
    end if;
  end loop;
end;
$$;

revoke execute on function public.save_mof_cells(jsonb) from public, anon;
grant execute on function public.save_mof_cells(jsonb) to authenticated;
