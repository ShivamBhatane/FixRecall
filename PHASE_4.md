# FixRecall Phase 4 — Meaning-Based Search

**What changed:** FixRecall can now search your saved fixes by meaning, not just exact words. Type a description of the problem you remember, and the backend combines a keyword search with a Gemini-powered meaning (vector) search to find the right fix. Results appear in the side panel with highlighted matches, **Copy** and **Open source** actions, and keyboard navigation.

---

## 1. Layman's terms

### Before Phase 4

- You could save fixes and see them in a list.
- To find an old fix you had to scroll through the list or remember exact words from its title.

### After Phase 4

- A search box sits at the top of the side panel.
- You type something like **"browser refuses my API call with login"** and, after a short pause (about 0.35 seconds), matching fixes appear.
- Search looks in two ways at once:
  1. **Exact words** — great for error codes like `ERR_CONNECTION_REFUSED`, `CORS`, or `localhost`.
  2. **Meaning** — Gemini turns your phrase into a "meaning fingerprint" and compares it with the fingerprints saved for each fix, so it can find a fix even when you use different words.
- The two ranked lists are combined into one list where fixes that rank highly in either search rise to the top.
- Each result card shows:
  - the fix title, source domain, and date
  - tags
  - a short preview of the most relevant text with your search words highlighted
  - **Copy** (copies the full solution text) and **Open source** (opens the original page in a new tab)
- Keyboard shortcuts work from the search box: **Arrow Up/Down** to move between results, **Enter** to open the selected result's source (or copy it if there is no link), and **Escape** to clear the search.
- Clearing the search box returns you to your normal saved-fixes list.
- If Gemini is temporarily unavailable, FixRecall still shows exact-word matches instead of failing completely. If the server or database is down, a friendly error and **Retry** button appear.

### Simple analogy

Think of Phase 4 as adding a knowledgeable librarian to your notebook. One helper looks for the exact words you said; another helper remembers what each note was _about_ and finds related notes even when you describe them differently. FixRecall combines both helpers' suggestions into one short list.

---

## 2. Technical explanation

### Architecture

| Layer    | Component                               | Responsibility                                                                            |
| -------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| Frontend | `apps/extension` (WXT, React, Tailwind) | Debounced search box, result cards, highlighting, copy/open actions, keyboard navigation  |
| Shared   | `packages/shared` (Zod schemas)         | `searchRequestSchema`, `searchResponseSchema`, `searchResultSchema`, `extractSearchTerms` |
| Backend  | `apps/web` (Next.js App Router)         | `POST /api/search`, auth, rate limiting, validation, hybrid ranking                       |
| Database | Supabase (PostgreSQL + pgvector)        | `search_fixes_keyword` and `search_fixes_vector` RPCs, RLS-protected                      |
| AI       | Google Gemini `gemini-embedding-001`    | Query embeddings with `taskType: RETRIEVAL_QUERY`                                         |

### Request flow

1. The side panel debounces typing (350 ms) and calls `POST /api/search` with the Supabase bearer token.
2. The route runs the shared auth helper, per-user rate limiter (60 requests/minute), and `searchRequestSchema` validation.
3. The search service runs two searches against the signed-in user's fixes:
   - **Keyword search:** `search_fixes_keyword(p_user_id, search_query, match_count)` uses the weighted `search_vector` with `websearch_to_tsquery('english', ...)` and `ts_rank_cd`, plus case-insensitive substring matching so exact error codes are found even if tokenization would miss them.
   - **Vector search:** the query is embedded by Gemini (`taskType: RETRIEVAL_QUERY`), then `search_fixes_vector(p_user_id, query_embedding_text, match_count)` orders the user's non-null embeddings by cosine distance (`<=>`).
   - Both RPCs are `security invoker`, filter by both `p_user_id` and `auth.uid()`, and are executable only by the `authenticated` role.
4. The two ranked ID lists are merged with **Reciprocal Rank Fusion** (`1 / (60 + rank)` summed across lists) in a pure, unit-tested function.
5. The top results are shaped into `SearchResult` objects with a query-relevant snippet and returned as `200 { results: [...] }`.

### Request and response shapes

`POST /api/search` accepts:

```json
{ "query": "browser refuses my API call with login", "limit": 10, "mode": "hybrid" }
```

- `query`: required, trimmed, 1–500 characters.
- `limit`: optional, 1–25, defaults to 10.
- `mode`: optional `hybrid` (default), `keyword`, or `vector` (useful for Phase 5 evaluation).

Each result contains `id`, `title`, `snippet`, `errorText`, `solutionText`, `sourceDomain`, `sourceUrl`, `tags`, `createdAt`, and `score`.

### Errors

| Status | Code                                            | When                                                              |
| ------ | ----------------------------------------------- | ----------------------------------------------------------------- |
| `400`  | `validation_error`, `invalid_json`              | Empty/too-long query, bad limit/mode, invalid JSON                |
| `401`  | `unauthorized`                                  | Missing, malformed, or expired token                              |
| `429`  | `rate_limited`                                  | More than 60 requests/minute for one user; includes `Retry-After` |
| `500`  | `server_not_configured`, `internal_error`       | Missing server env or an unexpected failure                       |
| `503`  | `embedding_unavailable`, `database_unavailable` | Query embedding failure in vector-only mode or a database failure |

In hybrid mode, an embedding failure (`EmbeddingUnavailableError` or `GeminiConfigError`) is logged and the service falls back to keyword-only results. Database errors are not hidden and return `503 database_unavailable`.

### Query embedding cache

`lib/search/query-embedding-cache.ts` wraps the query embedding call with a small bounded in-memory TTL cache (5 minutes, 100 entries, normalized keys, defensive copies). It is stored on `globalThis` so repeated identical searches do not call Gemini again across dev hot reloads.

### Files added / changed

Backend (`backend` branch):

- `supabase/migrations/20261225000000_search_functions.sql` — keyword and vector RPCs.
- `packages/shared/src/search.ts` — search schemas, limits, stop words, `extractSearchTerms`.
- `apps/web/lib/search/ranking.ts` — pure Reciprocal Rank Fusion.
- `apps/web/lib/search/snippet.ts` — query-relevant snippet builder.
- `apps/web/lib/search/query-embedding-cache.ts` — TTL query embedding cache.
- `apps/web/lib/search/repository.ts` — Supabase RPC calls.
- `apps/web/lib/search/service.ts` — hybrid/keyword/vector orchestration and fallback.
- `apps/web/lib/search/handlers.ts` — auth, rate limiting, validation, error mapping.
- `apps/web/lib/search/defaults.ts` — per-request Supabase client and shared deps.
- `apps/web/app/api/search/route.ts` — `POST` + `OPTIONS` with extension CORS.
- `apps/web/lib/embeddings/gemini.ts` — added `embedQuery` with `RETRIEVAL_QUERY`.

Frontend (`frontend` branch):

- `apps/extension/lib/api.ts` — `searchFixes(query)` and `SearchResult[]` parsing.
- `apps/extension/lib/highlight.ts` — pure highlight segment splitting.
- `apps/extension/lib/search.ts` — query normalization, copy text, active-index helpers.
- `apps/extension/lib/useDebouncedValue.ts` — debounce hook.
- `apps/extension/entrypoints/sidepanel/components/SearchPanel.tsx` — search box, result cards, copy, open source, keyboard navigation.
- `apps/extension/entrypoints/sidepanel/App.tsx` — debounced search state, stale-request protection, retry.
- `apps/extension/wxt.config.ts` — added `clipboardWrite` permission.

---

## 3. Prerequisites and verification

### One-time database step

In **Supabase Dashboard → SQL Editor**, run the new migration:

`supabase/migrations/20261225000000_search_functions.sql`

No new API keys or accounts are needed — reuse the existing Supabase and `GEMINI_API_KEY` setup. Restart/keep `npm run dev` running in `apps/web` so the new `/api/search` route is available.

### Verify the functions exist

```sql
select proname
from pg_proc
where proname in ('search_fixes_keyword', 'search_fixes_vector')
order by proname;
```

Expected: two rows.

### Verify saved embeddings

```sql
select user_id, title, source_url, vector_dims(embedding) as dims, created_at
from fixes
order by created_at desc
limit 5;
```

Expected: `dims = 768` for saved fixes.

### Manual acceptance checks

1. Save (or reuse) a CORS-related fix whose text talks about browsers blocking an API call or the origin allowlist.
2. Search **"browser refuses my API call with login"**. The CORS fix should appear even if those exact words are not in the title.
3. Save a fix containing an exact error code such as `ERR_CONNECTION_REFUSED`, then search that exact code. It should appear.
4. Confirm search words are highlighted in the snippet.
5. Click **Copy** and paste somewhere to confirm the full solution text is copied; the button briefly shows **Copied**.
6. Click **Open source** and confirm the source page opens in a new tab.
7. Use **Arrow Down/Up**, **Enter**, and **Escape** from the search box.
8. Clear the search box and confirm the normal **Saved fixes** list returns.
9. Stop the backend and search: the search error card with **Retry** should appear; start the backend and click **Retry**.
10. (Optional) Temporarily unset/break `GEMINI_API_KEY` and search: hybrid search should still return keyword matches without failing.

### Automated checks

- Backend: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.
- Frontend: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.

---

## 4. What's next

Phase 5 adds the dashboard experience: filters by tag/domain, edit and delete, settings with JSON export and delete-account, plus evaluation tooling for comparing keyword, vector, and hybrid search.
