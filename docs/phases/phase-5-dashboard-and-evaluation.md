# Phase 5 — Dashboard and Evaluation

See [PHASE_5.md](../../PHASE_5.md) for the full layman and technical write-up, environment setup, evaluation instructions, and manual acceptance checks.

## Summary

- **Dashboard:** `/dashboard` lists the signed-in user's fixes with tag and domain filters, inline edit, and delete confirmation, backed by the existing `/api/fixes` routes and pure filter helpers in `apps/web/lib/fixes/filter.ts`.
- **Settings:** `/settings` downloads all fixes as a JSON export (`GET /api/export`) and deletes the account (`DELETE /api/account`) after typing `DELETE`; the Auth Admin API call uses the server-only `SUPABASE_SECRET_KEY`.
- **Search events:** `POST /api/search` now returns `{ results, searchId }`, records a best-effort `search_events` row, and the extension reports Copy/Open source clicks to `POST /api/search/click`.
- **Evaluation:** `node scripts/evaluate-search.mjs --seed` seeds 30 fixture fixes and measures Top-1/Top-3 accuracy for keyword-only, vector-only, and hybrid search; it passes when hybrid beats at least one baseline.
- **Recorded result (2026-12-25, 30 fixture queries):** keyword-only **18/30 (60.0%)**, vector-only **30/30 (100.0%)**, hybrid **30/30 (100.0%)** — hybrid beats keyword-only and ties vector-only. See [PHASE_5.md](../../PHASE_5.md#recorded-evaluation-run-2026-12-25).
- **Shared:** `searchResponseSchema.searchId`, `searchClickRequestSchema`, `exportResponseSchema`.
- **Done when:** the dashboard filters, edits, and deletes fixes; export downloads JSON; delete-account removes the user and cascades their data; clicks appear in `search_events`; and the evaluation table shows hybrid beating at least one other mode.
