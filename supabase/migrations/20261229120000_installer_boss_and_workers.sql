-- Vicky: an installer is a company or team, with its boss's contact, then its workers.
-- `name` stays what jobs and POs list, `phone` is the boss's contact. Additive only.

alter table public.installers
  add column boss_name text check (boss_name is null or (boss_name = btrim(boss_name) and boss_name <> '')),
  -- [{"name": "...", "mobile": "..."}]
  add column workers jsonb not null default '[]' check (jsonb_typeof(workers) = 'array'),
  add column team_size integer check (team_size between 1 and 500);

grant insert (boss_name, workers, team_size) on table public.installers to authenticated;
grant update (boss_name, workers, team_size) on table public.installers to authenticated;
