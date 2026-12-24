-- The marketing Excel import in one transaction (audit A6). The app used to write it through many
-- API calls, so a failure part-way left new categories, vendors and events behind, or old and new
-- lines together. Security invoker: every write still goes through the caller's grants and RLS,
-- and the table checks refuse a bad row, which undoes the whole import.
--
-- plan is built by marketingImportPayload (marketing-excel-store.ts). Replace mode clears only the
-- kinds of sheet named in plan.found; categories, vendors and events are never cleared.
create function public.import_marketing(plan jsonb, replace_existing boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- RLS alone would let a reader's delete match no rows and report success.
  if not public.edits_marketing() then
    raise exception 'You can look at this page but not change it.' using errcode = '42501';
  end if;

  if replace_existing then
    delete from public.marketing_expenses where (plan -> 'found' ->> 'expenses')::boolean;
    delete from public.marketing_event_costs where (plan -> 'found' ->> 'events')::boolean;
    delete from public.marketing_prepaid_entries where (plan -> 'found' ->> 'prepaid')::boolean;
    delete from public.marketing_giveaways where (plan -> 'found' ->> 'giveaways')::boolean;
  end if;

  -- A name already there, whatever its case, is kept; the lines find it by name below.
  insert into public.marketing_categories (id, name, sort_order)
  select
    (added.item ->> 'id')::uuid,
    added.item ->> 'name',
    (select coalesce(max(c.sort_order), 0) from public.marketing_categories c) + added.position
  from jsonb_array_elements(plan -> 'new_categories') with ordinality as added(item, position)
  order by added.position
  on conflict (lower(name)) do nothing;

  insert into public.marketing_vendors (name)
  select named.name
  from jsonb_array_elements_text(plan -> 'vendors') with ordinality as named(name, position)
  order by named.position
  on conflict (lower(name)) do nothing;

  insert into public.marketing_events (id, name, starts_on, ends_on, venue, budget, notes)
  select added.id, added.name, added.starts_on, added.ends_on, added.venue, added.budget, added.notes
  from jsonb_to_recordset(plan -> 'new_events') as added(
    id uuid, name text, starts_on date, ends_on date, venue text, budget numeric, notes text
  );

  update public.marketing_events e
  set starts_on = changed.starts_on,
    ends_on = changed.ends_on,
    venue = changed.venue,
    budget = changed.budget,
    notes = changed.notes
  from jsonb_to_recordset(plan -> 'event_details') as changed(
    id uuid, starts_on date, ends_on date, venue text, budget numeric, notes text
  )
  where e.id = changed.id;

  insert into public.marketing_event_costs
    (event_id, cost_group, description, supplier_ref, foreign_amount, rate, unit, qty, remarks)
  select line.event_id, line.cost_group, line.description, line.supplier_ref, line.foreign_amount,
    line.rate, line.unit, line.qty, line.remarks
  from jsonb_to_recordset(plan -> 'costs') as line(
    event_id uuid, cost_group text, description text, supplier_ref text, foreign_amount text,
    rate numeric, unit text, qty numeric, remarks text
  );

  -- Left joins: a line whose vendor or category is missing must fail the import, not drop out of it.
  insert into public.marketing_expenses
    (spent_on, category_id, description, vendor_id, invoice_ref, currency, amount, amount_rm,
      event_id, payment_method, remarks)
  select line.spent_on, coalesce(c.id, line.category_id), line.description, v.id, line.invoice_ref,
    line.currency, line.amount, line.amount_rm, line.event_id, line.payment_method, line.remarks
  from jsonb_to_recordset(plan -> 'expenses') as line(
    spent_on date, category_id uuid, description text, vendor text, invoice_ref text,
    currency text, amount numeric, amount_rm numeric, event_id uuid, payment_method text,
    remarks text
  )
  left join public.marketing_vendors v on lower(v.name) = lower(line.vendor)
  left join jsonb_to_recordset(plan -> 'new_categories') as added(id uuid, name text)
    on added.id = line.category_id
  left join public.marketing_categories c on lower(c.name) = lower(added.name);

  insert into public.marketing_prepaid_entries
    (entry_on, vendor_id, kind, description, foreign_currency, foreign_amount, amount_rm, mof_ref,
      marketing_foc, remarks)
  select line.entry_on, v.id, line.kind, line.description, line.foreign_currency,
    line.foreign_amount, line.amount_rm, line.mof_ref, line.marketing_foc, line.remarks
  from jsonb_to_recordset(plan -> 'prepaid') as line(
    entry_on date, vendor text, kind text, description text, foreign_currency text,
    foreign_amount numeric, amount_rm numeric, mof_ref text, marketing_foc boolean, remarks text
  )
  left join public.marketing_vendors v on lower(v.name) = lower(line.vendor);

  insert into public.marketing_giveaways
    (given_on, supplier, invoice_no, item, given_to, qty, unit_cost)
  select line.given_on, line.supplier, line.invoice_no, line.item, line.given_to, line.qty,
    line.unit_cost
  from jsonb_to_recordset(plan -> 'giveaways') as line(
    given_on date, supplier text, invoice_no text, item text, given_to text, qty integer,
    unit_cost numeric
  );
end;
$$;

revoke execute on function public.import_marketing(jsonb, boolean) from public, anon;
grant execute on function public.import_marketing(jsonb, boolean) to authenticated;
