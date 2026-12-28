# Phase 4 — Meaning-Based Search

See [PHASE_4.md](../../PHASE_4.md) for the full layman and technical write-up, prerequisites, verification SQL, and manual acceptance checks.

## Summary

- **Backend:** `POST /api/search` with Zod validation, auth, rate limiting, keyword RPC, vector RPC, Reciprocal Rank Fusion ranking, relevant snippets, and keyword-only fallback when Gemini is unavailable.
- **Database:** `supabase/migrations/20261225000000_search_functions.sql` adds `search_fixes_keyword` and `search_fixes_vector`, both `security invoker`, filtered by `auth.uid()`, and granted only to `authenticated`.
- **Frontend:** debounced search box (350 ms), result cards with highlighted matches, **Copy** and **Open source**, keyboard navigation (**Arrow Up/Down**, **Enter**, **Escape**), loading/empty/error+Retry states, and stale-request protection.
- **Shared:** `searchRequestSchema`, `searchResponseSchema`, `searchResultSchema`, `extractSearchTerms`.
- **Done when:** searching "browser refuses my API call with login" finds the saved CORS fix, and an exact error code finds its fix.
