-- FixRecall Phase 2: enable Row Level Security and owner-only policies.
--
-- Every row in fixes and search_events belongs to exactly one auth.users row.
-- Signed-in users (role: authenticated) can only read or write rows whose
-- user_id equals their own auth.uid(). Anonymous requests get no table access.

alter table public.fixes enable row level security;
alter table public.search_events enable row level security;

-- Keep signed-out callers out at the table-privilege layer as well as RLS.
revoke all on table public.fixes from anon;
revoke all on table public.search_events from anon;

grant select, insert, update, delete on table public.fixes to authenticated;
grant select, insert, update, delete on table public.search_events to authenticated;

-- fixes ----------------------------------------------------------------------

drop policy if exists "Users can read their own fixes" on public.fixes;
create policy "Users can read their own fixes"
  on public.fixes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own fixes" on public.fixes;
create policy "Users can create their own fixes"
  on public.fixes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own fixes" on public.fixes;
create policy "Users can update their own fixes"
  on public.fixes
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own fixes" on public.fixes;
create policy "Users can delete their own fixes"
  on public.fixes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- search_events --------------------------------------------------------------

drop policy if exists "Users can read their own search events" on public.search_events;
create policy "Users can read their own search events"
  on public.search_events
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own search events" on public.search_events;
create policy "Users can create their own search events"
  on public.search_events
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own search events" on public.search_events;
create policy "Users can update their own search events"
  on public.search_events
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own search events" on public.search_events;
create policy "Users can delete their own search events"
  on public.search_events
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
