-- Vicky 2026-12-29: each Sales Director sees only their own team's costings and FOB enquiries.
-- MD, Purchasing and HR & Accounts still see all. Changes who reads, not what is stored.

alter policy "quotes: owner, team lead and see-all roles read"
  on public.quotes
  using (
    (select public.has_job_role('md', 'support', 'accounts'))
    or (
      (select public.has_job_role('director', 'sales', 'bd'))
      and public.in_my_team(salesperson_id)
    )
  );

-- The same rule for revisions, options, items and history.
create or replace function public.can_read_quote(quote uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quotes q
    where q.id = quote
      and (
        public.has_job_role('md', 'support', 'accounts')
        or (
          public.has_job_role('director', 'sales', 'bd')
          and public.in_my_team(q.salesperson_id)
        )
      )
  );
$$;

-- A director decides on their own team's submissions only.
alter policy "quote revisions: owner edits, md and director decide"
  on public.quote_revisions
  using (
    public.owns_quote(quote_id)
    or (select public.has_job_role('md'))
    or ((select public.has_job_role('director')) and public.can_read_quote(quote_id))
  )
  with check (
    public.owns_quote(quote_id)
    or (select public.has_job_role('md'))
    or ((select public.has_job_role('director')) and public.can_read_quote(quote_id))
  );

alter policy "fob enquiries: enquiry desk and own salesperson read"
  on public.fob_enquiries
  using (
    (select public.has_job_role('md', 'support', 'accounts'))
    or (
      (select public.has_job_role('director', 'sales', 'bd'))
      and public.in_my_team(salesperson_id)
    )
  );

alter policy "fob enquiries: enquiry desk and own salesperson add"
  on public.fob_enquiries
  with check (
    (select public.has_job_role('md', 'support', 'accounts'))
    or (
      (select public.has_job_role('director', 'sales', 'bd'))
      and public.in_my_team(salesperson_id)
    )
  );

alter policy "fob enquiries: enquiry desk and own salesperson edit"
  on public.fob_enquiries
  using (
    (select public.has_job_role('md', 'support', 'accounts'))
    or (
      (select public.has_job_role('director', 'sales', 'bd'))
      and public.in_my_team(salesperson_id)
    )
  )
  with check (
    (select public.has_job_role('md', 'support', 'accounts'))
    or (
      (select public.has_job_role('director', 'sales', 'bd'))
      and public.in_my_team(salesperson_id)
    )
  );
