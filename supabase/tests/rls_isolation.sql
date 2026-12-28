-- FixRecall Phase 2: Row Level Security isolation test.
--
-- Proves account A cannot read or modify account B's rows (and vice versa).
-- Run in the Supabase SQL Editor (or psql) AFTER both migrations have been
-- applied and at least two Google test accounts have signed in once.
--
-- By default this picks the two oldest users in auth.users. To choose specific
-- accounts, uncomment these two lines and fill in the UUIDs from
-- Authentication -> Users (or: select id, email from auth.users;):
--
-- select set_config('test.user_a', '00000000-0000-4000-8000-000000000001', false);
-- select set_config('test.user_b', '00000000-0000-4000-8000-000000000002', false);
--
-- Everything happens inside one transaction that ends with rollback, so no
-- test rows are left behind. Any failed check raises an exception with FAIL.

begin;

do $$
declare
  user_a uuid := nullif(current_setting('test.user_a', true), '')::uuid;
  user_b uuid := nullif(current_setting('test.user_b', true), '')::uuid;
begin
  if user_a is null or user_b is null then
    select id into user_a from auth.users order by created_at asc limit 1;
    select id into user_b from auth.users where id <> user_a order by created_at asc limit 1;
  end if;

  if user_a is null or user_b is null then
    raise exception 'RLS test needs at least two accounts in auth.users. Sign in with two Google test accounts first (or set test.user_a and test.user_b in this script).';
  end if;

  if user_a = user_b then
    raise exception 'RLS test needs two different accounts (test.user_a and test.user_b are the same).';
  end if;

  perform set_config('test.user_a', user_a::text, true);
  perform set_config('test.user_b', user_b::text, true);
  raise notice 'RLS test accounts: A=% B=%', user_a, user_b;
end $$;

set local role authenticated;

-- Seed one fix and one search event as account A. These inserts also prove the
-- insert policies let each user create rows for themselves.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated')::text,
  true
);

insert into public.fixes (id, user_id, title, error_text, solution_text, note, source_domain, tags)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  current_setting('test.user_a')::uuid,
  'Account A private fix',
  'TypeError: cannot read properties of undefined',
  'Guard the object before reading the property.',
  'Only account A should see this row.',
  'example.com',
  array['rls', 'account-a']
);

insert into public.search_events (id, user_id, query, result_ids)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11',
  current_setting('test.user_a')::uuid,
  'account A query',
  array['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid]
);

-- Seed one fix and one search event as account B.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.user_b'), 'role', 'authenticated')::text,
  true
);

insert into public.fixes (id, user_id, title, error_text, solution_text, note, source_domain, tags)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  current_setting('test.user_b')::uuid,
  'Account B private fix',
  'ReferenceError: localStorage is not defined',
  'Read browser storage inside the page or extension context.',
  'Only account B should see this row.',
  'example.org',
  array['rls', 'account-b']
);

insert into public.search_events (id, user_id, query, result_ids)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
  current_setting('test.user_b')::uuid,
  'account B query',
  array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'::uuid]
);

-- Account A: sees only its own rows and cannot touch account B's rows.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated')::text,
  true
);

do $$
declare
  user_a uuid := current_setting('test.user_a')::uuid;
  user_b uuid := current_setting('test.user_b')::uuid;
  fix_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  event_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
  visible_count integer;
  affected integer;
  blocked boolean;
begin
  if auth.uid() is distinct from user_a then
    raise exception 'RLS test setup error: expected to be acting as account A';
  end if;

  select count(*) into visible_count from public.fixes;
  if visible_count <> 1 then
    raise exception 'FAIL: account A sees % fixes rows (expected only its own 1)', visible_count;
  end if;

  select count(*) into visible_count from public.fixes where user_id = user_b;
  if visible_count <> 0 then
    raise exception 'FAIL: account A can read account B fixes';
  end if;

  select count(*) into visible_count from public.fixes where id = fix_b;
  if visible_count <> 0 then
    raise exception 'FAIL: account A can read account B fix by id';
  end if;

  update public.fixes set title = 'Tampered by A' where id = fix_b;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account A updated account B fix';
  end if;

  delete from public.fixes where id = fix_b;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account A deleted account B fix';
  end if;

  blocked := false;
  begin
    insert into public.fixes (user_id, title, error_text, solution_text)
    values (user_b, 'Spoofed by A', 'x', 'y');
  exception
    when insufficient_privilege then
      blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: account A inserted a fix owned by account B';
  end if;

  select count(*) into visible_count from public.search_events;
  if visible_count <> 1 then
    raise exception 'FAIL: account A sees % search_events rows (expected only its own 1)', visible_count;
  end if;

  select count(*) into visible_count from public.search_events where user_id = user_b;
  if visible_count <> 0 then
    raise exception 'FAIL: account A can read account B search events';
  end if;

  update public.search_events set query = 'tampered' where id = event_b;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account A updated account B search event';
  end if;

  delete from public.search_events where id = event_b;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account A deleted account B search event';
  end if;

  blocked := false;
  begin
    insert into public.search_events (user_id, query)
    values (user_b, 'spoofed query');
  exception
    when insufficient_privilege then
      blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: account A inserted a search event owned by account B';
  end if;

  raise notice 'PASS: account A only sees its own rows and cannot change account B rows.';
end $$;

-- Account B: sees only its own rows and cannot touch account A's rows.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.user_b'), 'role', 'authenticated')::text,
  true
);

do $$
declare
  user_b uuid := current_setting('test.user_b')::uuid;
  user_a uuid := current_setting('test.user_a')::uuid;
  fix_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  fix_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  event_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11';
  visible_count integer;
  affected integer;
  blocked boolean;
begin
  if auth.uid() is distinct from user_b then
    raise exception 'RLS test setup error: expected to be acting as account B';
  end if;

  select count(*) into visible_count from public.fixes;
  if visible_count <> 1 then
    raise exception 'FAIL: account B sees % fixes rows (expected only its own 1)', visible_count;
  end if;

  select count(*) into visible_count from public.fixes where id = fix_b and title = 'Account B private fix';
  if visible_count <> 1 then
    raise exception 'FAIL: account B cannot read its own unmodified fix';
  end if;

  select count(*) into visible_count from public.fixes where user_id = user_a;
  if visible_count <> 0 then
    raise exception 'FAIL: account B can read account A fixes';
  end if;

  select count(*) into visible_count from public.fixes where id = fix_a;
  if visible_count <> 0 then
    raise exception 'FAIL: account B can read account A fix by id';
  end if;

  update public.fixes set title = 'Tampered by B' where id = fix_a;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account B updated account A fix';
  end if;

  delete from public.fixes where id = fix_a;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account B deleted account A fix';
  end if;

  blocked := false;
  begin
    insert into public.fixes (user_id, title, error_text, solution_text)
    values (user_a, 'Spoofed by B', 'x', 'y');
  exception
    when insufficient_privilege then
      blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: account B inserted a fix owned by account A';
  end if;

  select count(*) into visible_count from public.search_events;
  if visible_count <> 1 then
    raise exception 'FAIL: account B sees % search_events rows (expected only its own 1)', visible_count;
  end if;

  select count(*) into visible_count from public.search_events where user_id = user_a;
  if visible_count <> 0 then
    raise exception 'FAIL: account B can read account A search events';
  end if;

  update public.search_events set query = 'tampered' where id = event_a;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account B updated account A search event';
  end if;

  delete from public.search_events where id = event_a;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: account B deleted account A search event';
  end if;

  blocked := false;
  begin
    insert into public.search_events (user_id, query)
    values (user_a, 'spoofed query');
  exception
    when insufficient_privilege then
      blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: account B inserted a search event owned by account A';
  end if;

  raise notice 'PASS: account B only sees its own rows and cannot change account A rows.';
end $$;

-- Anonymous requests get no table access at all.
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

do $$
declare
  blocked_fixes boolean := false;
  blocked_events boolean := false;
begin
  begin
    perform count(*) from public.fixes;
  exception
    when insufficient_privilege then
      blocked_fixes := true;
  end;

  begin
    perform count(*) from public.search_events;
  exception
    when insufficient_privilege then
      blocked_events := true;
  end;

  if not (blocked_fixes and blocked_events) then
    raise exception 'FAIL: anonymous role could read a protected table';
  end if;

  raise notice 'PASS: anonymous role cannot read fixes or search_events.';
end $$;

rollback;

select 'PASS: RLS isolation verified for fixes and search_events (A <-> B, anon denied).' as rls_test_result;
