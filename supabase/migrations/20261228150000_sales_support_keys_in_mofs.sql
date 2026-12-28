-- Sales support keys MOFs into the register: add and change the order and its product lines.
-- Cost, payments, invoices, supplier POs, installer claims and variation orders stay with the MD,
-- Purchasing and HR & Accounts.

create function public.can_key_in_mof()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_job_role('md', 'support', 'accounts', 'ssup');
$$;

revoke execute on function public.can_key_in_mof() from public, anon;
grant execute on function public.can_key_in_mof() to authenticated;

alter policy "mofs: register editors add"
  on public.mofs
  with check ((select public.can_key_in_mof()));

alter policy "mofs: register editors edit"
  on public.mofs
  using ((select public.can_key_in_mof()))
  with check ((select public.can_key_in_mof()));

alter policy "mof lines: register editors add"
  on public.mof_lines
  with check ((select public.can_key_in_mof()));

alter policy "mof lines: register editors edit"
  on public.mof_lines
  using ((select public.can_key_in_mof()))
  with check ((select public.can_key_in_mof()));

alter policy "mof lines: register editors remove"
  on public.mof_lines
  using ((select public.can_key_in_mof()));

alter policy "mof changes: register editors add"
  on public.mof_changes
  with check (
    (select public.can_key_in_mof())
    and field <> 'order_total'
    and (field <> 'cost' or (select public.can_see_mof_cost()))
  );

create or replace function public.update_mof_total(
  mof_id uuid,
  contract_sum numeric,
  vo_amount numeric,
  reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_mof public.mofs;
begin
  if not (select public.can_key_in_mof()) then
    raise exception 'Only the MD, Purchasing, HR & Accounts or Sales support can change the order total.'
      using errcode = '42501';
  end if;

  if btrim(coalesce(update_mof_total.reason, '')) = '' then
    raise exception 'Give the reason for the change in order total.'
      using errcode = '22023';
  end if;

  select * into current_mof
  from public.mofs m
  where m.id = update_mof_total.mof_id
  for update;

  if not found then
    raise exception 'MOF not found.' using errcode = 'P0002';
  end if;

  if round(update_mof_total.vo_amount, 2) <> current_mof.vo_amount then
    raise exception 'Add or change variation orders on the MOF''s VO list.'
      using errcode = '22023';
  end if;

  insert into public.mof_total_changes (mof_id, old_total, new_total, reason)
  values (
    current_mof.id,
    current_mof.contract_sum + current_mof.vo_amount,
    round(update_mof_total.contract_sum, 2) + current_mof.vo_amount,
    btrim(update_mof_total.reason)
  );

  update public.mofs m
  set contract_sum = round(update_mof_total.contract_sum, 2)
  where m.id = current_mof.id;
end;
$$;
