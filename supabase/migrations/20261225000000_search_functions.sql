-- FixRecall search RPC functions.
--
-- Both functions are SECURITY INVOKER and filter by the signed-in user's id
-- plus auth.uid(), so Row Level Security remains the primary guard. They are
-- callable only by the authenticated role.
--
-- Run this after the core table and RLS migrations.

create or replace function public.search_fixes_keyword(
  p_user_id uuid,
  search_query text,
  match_count integer default 20
)
returns table (
  id uuid,
  title text,
  error_text text,
  solution_text text,
  note text,
  source_url text,
  source_domain text,
  tags text[],
  created_at timestamptz,
  updated_at timestamptz,
  keyword_rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with normalized as (
    select
      pg_catalog.btrim(coalesce(search_query, '')) as term,
      pg_catalog.websearch_to_tsquery('english'::pg_catalog.regconfig, coalesce(search_query, '')) as ts_query
  )
  select
    f.id,
    f.title,
    f.error_text,
    f.solution_text,
    f.note,
    f.source_url,
    f.source_domain,
    f.tags,
    f.created_at,
    f.updated_at,
    pg_catalog.ts_rank_cd(f.search_vector, n.ts_query) as keyword_rank
  from public.fixes f
  cross join normalized n
  where f.user_id = p_user_id
    and f.user_id = (select auth.uid())
    and (
      f.search_vector @@ n.ts_query
      or (
        n.term <> ''
        and (
          pg_catalog.strpos(pg_catalog.lower(f.title), pg_catalog.lower(n.term)) > 0
          or pg_catalog.strpos(pg_catalog.lower(f.error_text), pg_catalog.lower(n.term)) > 0
          or pg_catalog.strpos(pg_catalog.lower(f.solution_text), pg_catalog.lower(n.term)) > 0
          or pg_catalog.strpos(pg_catalog.lower(f.note), pg_catalog.lower(n.term)) > 0
        )
      )
    )
  order by
    pg_catalog.ts_rank_cd(f.search_vector, n.ts_query) desc,
    f.created_at desc
  limit least(greatest(coalesce(match_count, 20), 1), 50);
$$;

comment on function public.search_fixes_keyword(uuid, text, integer) is
  'Full-text + exact substring search over one user''s fixes, ordered by relevance.';

create or replace function public.search_fixes_vector(
  p_user_id uuid,
  query_embedding_text text,
  match_count integer default 20
)
returns table (
  id uuid,
  title text,
  error_text text,
  solution_text text,
  note text,
  source_url text,
  source_domain text,
  tags text[],
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    f.id,
    f.title,
    f.error_text,
    f.solution_text,
    f.note,
    f.source_url,
    f.source_domain,
    f.tags,
    f.created_at,
    f.updated_at
  from public.fixes f
  where f.user_id = p_user_id
    and f.user_id = (select auth.uid())
    and f.embedding is not null
    and query_embedding_text is not null
  order by f.embedding operator(extensions.<=>) (query_embedding_text)::extensions.vector(768)
  limit least(greatest(coalesce(match_count, 20), 1), 50);
$$;

comment on function public.search_fixes_vector(uuid, text, integer) is
  'Cosine-distance vector search over one user''s fixes using their 768-dim embeddings.';

revoke all on function public.search_fixes_keyword(uuid, text, integer) from public;
revoke all on function public.search_fixes_vector(uuid, text, integer) from public;
revoke all on function public.search_fixes_keyword(uuid, text, integer) from anon;
revoke all on function public.search_fixes_vector(uuid, text, integer) from anon;
grant execute on function public.search_fixes_keyword(uuid, text, integer) to authenticated;
grant execute on function public.search_fixes_vector(uuid, text, integer) to authenticated;
