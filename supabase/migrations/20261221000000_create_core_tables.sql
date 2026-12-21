-- FixRecall Phase 2: core tables, indexes, and triggers.
--
-- Embeddings use 768 dimensions. Phase 3 will request that size from Gemini
-- (gemini-embedding-001 with outputDimensionality: 768).
--
-- Run this migration before 20261221000100_enable_rls.sql.

create extension if not exists vector with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.fixes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  error_text text not null default '',
  solution_text text not null default '',
  note text not null default '',
  source_url text not null default '',
  source_domain text not null default '',
  tags text[] not null default '{}',
  embedding extensions.vector(768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(error_text, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(solution_text, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(note, '')), 'D')
  ) stored,
  constraint fixes_title_not_blank check (char_length(btrim(title)) > 0),
  constraint fixes_has_content check (
    char_length(btrim(error_text)) > 0 or char_length(btrim(solution_text)) > 0
  ),
  constraint fixes_max_tags check (cardinality(tags) <= 10)
);

comment on table public.fixes is 'Saved fixes owned by a Supabase Auth user.';
comment on column public.fixes.embedding is '768-dimensional Gemini embedding for semantic search.';
comment on column public.fixes.search_vector is 'Weighted full-text vector generated from the text columns.';

create table if not exists public.search_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  query text not null,
  result_ids uuid[] not null default '{}',
  clicked_id uuid references public.fixes (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint search_events_query_not_blank check (char_length(btrim(query)) > 0)
);

comment on table public.search_events is 'Search history for ranking evaluation and click tracking.';

-- Per-user lookups and newest-first listing.
create index if not exists fixes_user_id_idx on public.fixes (user_id);
create index if not exists fixes_user_created_at_idx on public.fixes (user_id, created_at desc);

-- Vector index for semantic search (cosine distance).
create index if not exists fixes_embedding_hnsw_idx
  on public.fixes
  using hnsw (embedding extensions.vector_cosine_ops);

-- Full-text index on the weighted text vector, plus tag filtering.
create index if not exists fixes_search_vector_gin_idx
  on public.fixes
  using gin (search_vector);
create index if not exists fixes_tags_gin_idx on public.fixes using gin (tags);

create index if not exists search_events_user_id_idx on public.search_events (user_id);
create index if not exists search_events_user_created_at_idx
  on public.search_events (user_id, created_at desc);
create index if not exists search_events_clicked_id_idx on public.search_events (clicked_id);

drop trigger if exists fixes_set_updated_at on public.fixes;
create trigger fixes_set_updated_at
  before update on public.fixes
  for each row
  execute function public.set_updated_at();
