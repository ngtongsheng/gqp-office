-- Audit A12: two samples saved at once with a blank code both read the same highest TS number,
-- so the second one failed with "That code is already used.".

create or replace function public.guard_custom_sample_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := (select auth.uid());
  today constant date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  next_number integer;
begin
  if tg_op = 'INSERT' then
    -- One insert at a time until commit, so the next one reads this code before picking its own.
    -- Typed codes wait too: an uncommitted TS-### would be invisible to a blank one.
    perform pg_advisory_xact_lock(hashtext('custom_samples.code'));
    if new.code is null then
      select coalesce(max(substring(code from '^TS-([0-9]+)$')::integer), 0) + 1
        into next_number
        from public.custom_samples;
      new.code := 'TS-' || lpad(next_number::text, greatest(3, length(next_number::text)), '0');
    end if;
    return new;
  end if;

  if me is null then
    return new;
  end if;

  if old.given_on is not null then
    raise exception 'A given-away sample cannot be changed.' using errcode = '42501';
  end if;

  if (new.code, new.received_on, new.design_name, new.design_no, new.supplier, new.size, new.qty,
      new.photo_path, new.notes)
    is distinct from (old.code, old.received_on, old.design_name, old.design_no, old.supplier,
      old.size, old.qty, old.photo_path, old.notes)
    and not public.keeps_custom_samples() then
    raise exception 'Only the office records custom samples.' using errcode = '42501';
  end if;

  if (new.given_to, new.gift_reason) is distinct from (old.given_to, old.gift_reason) then
    if not public.keeps_custom_samples() and not public.borrows_custom_sample(old.id) then
      raise exception 'Only the office or the borrower gives a sample away.'
        using errcode = '42501';
    end if;
    new.given_on := today;
    new.given_by := me;
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_custom_sample_write() from public, anon, authenticated;
