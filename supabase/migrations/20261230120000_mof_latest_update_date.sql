-- Vicky 2026-12-30: the Full register shows when "Latest update" was last written.
-- Filled from now on; earlier updates have no known date and stay empty.
alter table public.mofs add column latest_update_on date;

create function public.stamp_mof_latest_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.latest_update is not null then
      new.latest_update_on = (now() at time zone 'Asia/Kuala_Lumpur')::date;
    end if;
  elsif new.latest_update is distinct from old.latest_update then
    new.latest_update_on = (now() at time zone 'Asia/Kuala_Lumpur')::date;
  end if;
  return new;
end;
$$;

revoke execute on function public.stamp_mof_latest_update() from public, anon, authenticated;

create trigger stamp_mof_latest_update
  before insert or update on public.mofs
  for each row execute function public.stamp_mof_latest_update();
