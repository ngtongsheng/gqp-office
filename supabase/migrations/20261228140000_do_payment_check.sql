-- Payment is checked before every delivery, so the tick moves from the MOF to each DO.
-- mofs.payment_checked stays as it was; nothing is removed.

alter table public.delivery_orders
  add column payment_checked boolean not null default false;

-- Deliveries already done were checked under the MOF's tick. Upcoming ones are checked again.
alter table public.delivery_orders disable trigger guard_delivery_order;
update public.delivery_orders o set payment_checked = true
from public.mofs m, public.jobs j
where m.id = o.mof_id and j.id = o.job_id and m.payment_checked and j.status = 'done';
alter table public.delivery_orders enable trigger guard_delivery_order;

-- Security definer: HR & Accounts tick this but cannot otherwise change a DO.
create function public.set_do_payment_checked(p_job_id uuid, p_checked boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mof_id uuid;
begin
  if not (select public.is_active())
    or not (select public.has_job_role('md', 'support', 'accounts')) then
    raise exception 'You cannot tick the payment check.' using errcode = '42501';
  end if;

  update public.delivery_orders set payment_checked = p_checked
  where job_id = p_job_id
  returning mof_id into v_mof_id;
  if v_mof_id is null then
    raise exception 'DO not found.' using errcode = 'P0002';
  end if;
  return v_mof_id;
end;
$$;

revoke execute on function public.set_do_payment_checked(uuid, boolean) from public, anon;
grant execute on function public.set_do_payment_checked(uuid, boolean) to authenticated;
