-- Several invoices per MOF (Vicky, 2026-12-28), added on the MOF page or in Collection. Anyone who
-- sees the MOF sees them, so a salesperson knows whether to ask for one. mofs.invoice_no and
-- mofs.invoice_date now follow the earliest invoice, so ageing, commission and reports are unchanged.
-- Nothing is removed: what each MOF already holds becomes its first invoice.
create table public.mof_invoices (
  id uuid primary key default gen_random_uuid(),
  mof_id uuid not null references public.mofs (id),
  invoice_no text check (invoice_no is null or (invoice_no = btrim(invoice_no) and invoice_no <> '')),
  invoice_date date,
  amount numeric(14,2) check (amount > 0),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) default auth.uid(),
  check (invoice_no is not null or invoice_date is not null)
);

create index mof_invoices_mof_id_idx on public.mof_invoices (mof_id);

alter table public.mof_invoices enable row level security;

revoke all on table public.mof_invoices from anon, authenticated;
grant select, delete on table public.mof_invoices to authenticated;
grant insert (mof_id, invoice_no, invoice_date, amount) on table public.mof_invoices to authenticated;

create policy "mof invoices: with the MOF"
  on public.mof_invoices for select
  to authenticated
  using (exists (select 1 from public.mofs m where m.id = mof_id));

create policy "mof invoices: register editors add"
  on public.mof_invoices for insert
  to authenticated
  with check ((select public.has_job_role('md', 'support', 'accounts')));

create policy "mof invoices: register editors remove"
  on public.mof_invoices for delete
  to authenticated
  using ((select public.has_job_role('md', 'support', 'accounts')));

insert into public.mof_invoices (mof_id, invoice_no, invoice_date)
select id, nullif(btrim(invoice_no), ''), invoice_date
from public.mofs
where nullif(btrim(invoice_no), '') is not null or invoice_date is not null;

-- Once a MOF has invoices, they decide its invoice number and date.
create function public.keep_mof_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.mof_invoices i where i.mof_id = new.id) then
    select i.invoice_no into new.invoice_no
    from public.mof_invoices i
    where i.mof_id = new.id
    order by i.invoice_date nulls last, i.created_at
    limit 1;
    select min(i.invoice_date) into new.invoice_date
    from public.mof_invoices i
    where i.mof_id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_mof_invoice() from public, anon, authenticated;

create trigger keep_mof_invoice
  before update on public.mofs
  for each row execute function public.keep_mof_invoice();

-- A number or date that arrives on the MOF itself (pasting from a sheet) becomes its first invoice.
create function public.add_first_mof_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (nullif(btrim(new.invoice_no), '') is not null or new.invoice_date is not null)
    and not exists (select 1 from public.mof_invoices i where i.mof_id = new.id)
  then
    insert into public.mof_invoices (mof_id, invoice_no, invoice_date)
    values (new.id, nullif(btrim(new.invoice_no), ''), new.invoice_date);
  end if;
  return null;
end;
$$;

revoke execute on function public.add_first_mof_invoice() from public, anon, authenticated;

create trigger add_first_mof_invoice
  after insert or update of invoice_no, invoice_date on public.mofs
  for each row
  -- Not when the change comes from the invoices themselves.
  when (pg_trigger_depth() = 0)
  execute function public.add_first_mof_invoice();

create function public.copy_invoice_to_mof()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  mof uuid := coalesce(new.mof_id, old.mof_id);
begin
  -- keep_mof_invoice fills both from what is left; with none left they stay empty.
  update public.mofs set invoice_no = null, invoice_date = null where id = mof;
  return null;
end;
$$;

revoke execute on function public.copy_invoice_to_mof() from public, anon, authenticated;

create trigger copy_invoice_to_mof
  after insert or delete on public.mof_invoices
  for each row execute function public.copy_invoice_to_mof();
