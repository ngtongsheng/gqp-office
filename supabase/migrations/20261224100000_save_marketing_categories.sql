-- Saving the marketing categories in one transaction (audit A5). The app used to delete first and
-- upsert second, so a refused upsert left the deletes done. The unique index on lower(name) cannot
-- be deferred, so renamed rows move out of the way first and two names can swap. Security invoker:
-- every write still goes through the caller's grants and RLS.
--
-- categories is the whole list in its new order, each with id and name. Rows missing from it are
-- deleted, which the foreign key refuses for a category any expense uses.
create function public.save_marketing_categories(categories jsonb)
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

  delete from public.marketing_categories c
  where c.id not in (
    select listed.id
    from jsonb_to_recordset(save_marketing_categories.categories) as listed(id uuid)
  );

  update public.marketing_categories c
  set name = c.id::text
  from jsonb_to_recordset(save_marketing_categories.categories) as listed(id uuid, name text)
  where c.id = listed.id and c.name <> listed.name;

  insert into public.marketing_categories (id, name, sort_order)
  select (listed.item ->> 'id')::uuid, listed.item ->> 'name', listed.position
  from jsonb_array_elements(save_marketing_categories.categories)
    with ordinality as listed(item, position)
  on conflict (id) do update set name = excluded.name, sort_order = excluded.sort_order;
end;
$$;

revoke execute on function public.save_marketing_categories(jsonb) from public, anon;
grant execute on function public.save_marketing_categories(jsonb) to authenticated;
