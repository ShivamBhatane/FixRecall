# FixRecall Phase 5 — Dashboard, Click Tracking & Search Evaluation

**What changed:** The dashboard at `localhost:3000` is now a real fix manager. You can browse all saved fixes, filter by tag or domain, edit a fix, delete it, export everything as JSON, and delete your account. Search clicks are now logged in `search_events`, and an evaluation script measures keyword-only, vector-only, and hybrid search accuracy on 30 realistic queries so you can prove hybrid search works.

---

## 1. Layman's terms

### Before Phase 5

- The extension could save and search fixes.
- The dashboard only proved that login worked.
- Nothing recorded whether a search result was actually clicked.
- There was no way to measure which search mode worked best.

### After Phase 5

#### A real dashboard for your fixes

Sign in at `http://localhost:3000/dashboard` and you see **Your fixes**:

- Every saved fix is shown with its title, tags, error text, solution, note, source link, and saved date.
- **Tag filter** and **Domain filter** dropdowns narrow the list to e.g. only `#cors` fixes or only fixes from `stackoverflow.com`. You can combine both filters and clear them with one click.
- **Edit** opens the fix in a form. Change the title, error, solution, note, source URL, or comma-separated tags and save. The backend regenerates the embedding automatically when searchable text changes.
- **Delete** asks for an inline confirmation, then removes the fix permanently.
- Loading, empty-list, no-filter-matches, and error-with-Retry states are all handled.

#### Settings: export and delete account

The new **Settings** page (`/settings`) has two sections:

- **Export your data** downloads a JSON file (`fixrecall-export-YYYY-MM-DD.json`) containing every saved fix and an `exportedAt` timestamp. It is a backup and a "your data is yours" guarantee.
- **Delete account** permanently deletes your account, your fixes, and your search history. You must type `DELETE` to enable the button. This is required for a Chrome Web Store launch and is good privacy practice.

#### Search click tracking

After a search you can **Copy** a solution or **Open source**. FixRecall now quietly records in `search_events`:

- what you searched for,
- which result IDs were shown,
- which result you clicked (or copied),
- when it happened.

The UI does not wait on this tracking request, so a logging failure never blocks copying or opening a link. The dashboard never shows this table; it stays private to your account through Row Level Security.

#### A search quality report (the resume number)

`scripts/evaluate-search.mjs` ships with a fixture of **30 realistic developer fixes** and **30 realistic queries**, each paired with the fix it should find. Example pairs:

- _"browser refuses my API call with login"_ → the saved CORS fix
- _"Postgres cannot compare uuid column with text parameter"_ → the `operator does not exist: uuid = text` fix
- _"Docker Desktop mount denied path is not shared from host on Windows"_ → the Docker volume-sharing fix

The script runs every query in three modes and prints:

| Search mode  | Top-1       | Top-3       |
| ------------ | ----------- | ----------- |
| Keyword only | x/30 (x.x%) | x/30 (x.x%) |
| Vector only  | x/30 (x.x%) | x/30 (x.x%) |
| **Hybrid**   | x/30 (x.x%) | x/30 (x.x%) |

- **Top-1 accuracy:** the expected fix was the very first result.
- **Top-3 accuracy:** the expected fix was among the first three results.

The goal is for **hybrid search to beat at least one of keyword-only or vector-only** on Top-1 or Top-3 accuracy. The script prints `PASS` or `FAIL` and exits non-zero on `FAIL`.

### Simple analogy

Think of Phase 5 as three upgrades at once:

1. The dashboard became the **filing cabinet**: open any drawer (filter), pull out a card (view), edit it, or throw it away.
2. Settings is the **"take my file home" button** (export) and the **shredder** (delete account).
3. Click tracking is a **suggestion box** that notes which card you actually picked, and the evaluation script is a **practice test** that gives keyword, vector, and hybrid search the same 30 questions and grades them.

---

## 2. Technical explanation

### Architecture

| Layer    | Component                                                           | Responsibility                                                                                        |
| -------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Frontend | `apps/web` dashboard (`/dashboard`, `/settings`)                    | Fix list, tag/domain filters, edit form, delete confirmation, JSON export, delete-account UI          |
| Frontend | `apps/extension` side panel (`frontend` branch)                     | Sends click events after **Copy** / **Open source** without blocking the UI                           |
| Shared   | `packages/shared` (Zod schemas)                                     | `searchResponseSchema.searchId`, `searchClickRequestSchema`, `exportResponseSchema`                   |
| Backend  | `apps/web` API routes                                               | `POST /api/search`, `POST /api/search/click`, `GET /api/export`, `DELETE /api/account`                |
| Database | Supabase Postgres + RLS                                             | Existing `search_events` table stores queries/results/clicks; cascade delete removes fixes and events |
| Admin    | Supabase Auth Admin API                                             | Deletes a user account with a server-only secret key after verifying the caller's bearer token        |
| Tooling  | `scripts/evaluate-search.mjs` + `scripts/search-eval-fixtures.json` | Seeds fixture fixes and measures Top-1/Top-3 accuracy for `keyword`, `vector`, and `hybrid`           |

### Dashboard

- `apps/web/app/dashboard/page.tsx` is a Server Component that verifies Supabase claims from cookies and redirects to `/login?next=/dashboard` when signed out. It renders `AppHeader`, `AccountCard`, and `FixManager`.
- `apps/web/app/settings/page.tsx` uses the same guard and renders `SettingsPanel`.
- `apps/web/components/FixManager.tsx` is a Client Component. It gets the browser session's access token from Supabase and calls the existing fixes API:
  - `GET /api/fixes` — initial list (then newest-first from the API).
  - `PATCH /api/fixes/[id]` — edit form save.
  - `DELETE /api/fixes/[id]` — confirmed delete.
- Filtering is client-side over the loaded fixes using pure helpers in `apps/web/lib/fixes/filter.ts`:
  - `collectTagOptions`, `collectDomainOptions`, `filterFixes`, `parseTagInput`.
  - Options are sorted and unique; filters combine with AND; stale filters reset if the last matching fix is edited or deleted.
- `apps/web/components/FixEditForm.tsx` renders the editable fields. Tags are parsed from comma-separated input (`#` stripped, trimmed, de-duplicated) and validated by the backend. The form displays the API's error message and field details on `400 validation_error`.
- `apps/web/lib/dashboard/client-api.ts` is a small browser API client:
  - Reads the access token via `supabase.auth.getSession()`.
  - Sends `Authorization: Bearer <token>` and parses responses with the shared Zod schemas.
  - Throws `ApiClientError` with `status`, `code`, `message`, and `details` (the shared error envelope) or a friendly network error.
- `ApiCheckCard` from Phase 2 was removed; the dashboard now exercises the API through real fix management.

### Settings: export

- `GET /api/export` (`apps/web/app/api/export/route.ts` → `lib/account/handlers.ts`):
  - Requires a valid bearer token.
  - Lists the caller's fixes through the token-scoped Supabase client (RLS enforced) using `createSupabaseFixesRepository(...).list(userId)`.
  - Returns `200 { exportedAt, fixes }` with `Content-Disposition: attachment; filename="fixrecall-export-YYYY-MM-DD.json"` and `Cache-Control: no-store`.
  - Errors: `401 unauthorized`, `500 server_not_configured`, `503 database_unavailable`, `500 internal_error`.
- The Settings page fetches the JSON, creates a `Blob`, triggers a browser download, and revokes the object URL.

### Settings: delete account

- `DELETE /api/account` (`apps/web/app/api/account/route.ts` → `lib/account/`):
  - Authenticates the bearer token first. The user ID comes only from verified claims, never from the request body.
  - Deletes that user through `supabase.auth.admin.deleteUser(userId)` using a **server-only** admin client built from `SUPABASE_SECRET_KEY` (`lib/account/delete.ts`).
  - Deleting `auth.users` cascades to `public.fixes` and `public.search_events` through their `on delete cascade` foreign keys.
  - Returns `204` on success.
  - Errors: `401 unauthorized`, `500 server_not_configured` when `SUPABASE_SECRET_KEY` is missing or publishable config is missing, `503 account_deletion_failed` when the Auth Admin API rejects the deletion, `500 internal_error` otherwise.
- **Why a secret key here?** Supabase Auth's Admin API (`auth.admin.deleteUser`) is the supported way to delete an auth user and requires a secret/service-role key. This is the one narrow admin operation in the backend: the key is read from a non-`NEXT_PUBLIC_` env var, used only inside the `deleteAccount` dependency, and never sent to the browser or returned in errors. Every other route still uses the caller's token so RLS applies.
- The Settings UI requires typing `DELETE` before enabling **Delete my account**, calls the API, clears the local browser session, and redirects to `/login?deleted=1`, where a confirmation notice is shown.
- `SUPABASE_SECRET_KEY` is optional for everything else. If it is absent, the dashboard works normally and account deletion returns the clear `server_not_configured` message.

### Search event logging and click tracking

- `POST /api/search` now returns `200 { results: SearchResult[], searchId: string | null }`.
- `apps/web/lib/search/repository.ts` adds:
  - `recordSearch(userId, query, resultIds)` → inserts into `search_events` (`user_id`, `query`, `result_ids`) and returns the new row id.
  - `recordClick(userId, searchId, clickedId)` → updates `clicked_id` where `user_id`, `id`, and `result_ids` contains `clickedId` (so a user can only mark a fix that was part of their own search results) and returns whether a row was updated.
- `apps/web/lib/search/service.ts` records the search event best-effort after computing results. If the insert fails, it logs a warning and returns `searchId: null` so search results are never lost. Click updates still propagate database errors as `503 database_unavailable`.
- `POST /api/search/click` (`apps/web/app/api/search/click/route.ts`):
  - Request body: `{ searchId: UUID, clickedId: UUID }` (`searchClickRequestSchema`).
  - Requires auth and the shared rate limiter; uses the shared error envelope and extension CORS (`OPTIONS` + `POST`).
  - Returns `204` when a matching own search event was updated, `404 not_found` when no event/result matched, `400 validation_error` / `invalid_json` for bad input.
- The extension (`frontend` branch) stores the returned `searchId` with the results and calls `POST /api/search/click` fire-and-forget after a **Copy** or **Open source** action. Errors are ignored so tracking never interferes with the user action.

### Search evaluation tooling

- `scripts/search-eval-fixtures.json` contains 30 fixture fixes (realistic titles, error text, solutions, notes, sources, tags) and 30 queries. Each query has `query` and `expectedKey`, which maps to one fixture fix key.
- `scripts/evaluate-search.mjs`:
  1. Reads environment variables, loading `apps/web/.env.local` if present, without overriding already-set shell variables.
  2. Gets an access token from `EVAL_ACCESS_TOKEN`, or signs in with `EVAL_EMAIL` / `EVAL_PASSWORD` against Supabase Auth's password grant using the publishable key (`POST {supabaseUrl}/auth/v1/token?grant_type=password`).
  3. Lists fixes via `GET /api/fixes` and matches fixture fixes by exact title.
     - Missing fixes are created only with `--seed` (`POST /api/fixes`, which calls Gemini for embeddings); without `--seed` the script lists what is missing and exits.
     - `--cleanup` deletes only the fixture fixes created during that run after evaluation finishes.
  4. Runs every query against `POST /api/search` with `limit: 10` for `mode: "keyword"`, `"vector"`, and `"hybrid"`.
  5. Records Top-1 and Top-3 accuracy per mode, prints a table, prints the hybrid misses beyond Top-3, and exits `0` only if hybrid strictly beats keyword-only or vector-only on Top-1 or Top-3 accuracy.
  6. Automatically waits and retries on `429 rate_limited` responses using `Retry-After` (the API allows 60 requests/minute per user, and a full run makes ~120 requests including seeding).
- Default API base is `http://localhost:3000`, overridable with `FIXRECALL_API_URL`.

### Files added / changed

Backend (`backend` branch):

- `packages/shared/src/search.ts` — `searchResponseSchema.searchId`, `searchClickRequestSchema`, types.
- `packages/shared/src/api.ts` — `exportResponseSchema`.
- `apps/web/lib/search/repository.ts` — `recordSearch`, `recordClick`.
- `apps/web/lib/search/service.ts` — returns `{ results, searchId }`, best-effort event logging, click recording.
- `apps/web/lib/search/handlers.ts` — click handler, search response pass-through.
- `apps/web/app/api/search/click/route.ts` — `POST` + `OPTIONS`.
- `apps/web/lib/supabase/config.ts` — `SupabaseAdminConfigError`, `getSupabaseAdminConfig`.
- `apps/web/lib/account/{delete,handlers,defaults}.ts` — export + delete-account logic.
- `apps/web/app/api/export/route.ts`, `apps/web/app/api/account/route.ts`.
- `apps/web/lib/fixes/filter.ts` — pure tag/domain filtering and tag parsing.
- `apps/web/lib/dashboard/client-api.ts` — browser bearer-token API client.
- `apps/web/components/{AppHeader,AccountCard,FixManager,FixCard,FixEditForm,SettingsPanel}.tsx`.
- `apps/web/app/dashboard/page.tsx` — real dashboard; `apps/web/app/settings/page.tsx` — new settings page.
- `apps/web/components/LoginPanel.tsx`, `apps/web/app/login/page.tsx` — account-deleted notice.
- `apps/web/components/Icons.tsx` — edit, trash, and download icons.
- `apps/web/components/ApiCheckCard.tsx` — removed (replaced by real fix management).
- `apps/web/.env.example` — documented `SUPABASE_SECRET_KEY` and evaluation variables.
- `scripts/evaluate-search.mjs`, `scripts/search-eval-fixtures.json` — evaluation script and dataset.
- `eslint.config.js` — Node globals for `scripts/**/*.mjs`.

Frontend (`frontend` branch):

- `apps/extension/lib/api.ts` — `searchFixes` returns `{ results, searchId }`; `trackSearchClick` posts to `/api/search/click`.
- `apps/extension/entrypoints/sidepanel/components/SearchPanel.tsx` — reports Copy/Open source clicks.
- `apps/extension/entrypoints/sidepanel/App.tsx` — stores `searchId` with search results and sends click events fire-and-forget.
- Shared files synced from `backend`: search and API schemas plus tests.

---

## 3. Prerequisites and verification

### Database

No new migration is needed. `search_events` and its RLS policies (`select`/`insert`/`update`/`delete` for the owner) were created in Phase 2, and the Phase 4 migration is unchanged.

### Environment

Add the optional delete-account secret to `apps/web/.env.local` (server-only, never commit, never paste in chat):

```dotenv
SUPABASE_SECRET_KEY=your-supabase-secret-key
```

Find it in **Supabase Dashboard → Project Settings → API Keys** (secret key `sb_secret_...`, or a legacy `service_role` key). Restart `npm run dev` after changing env files. Without this variable everything except account deletion still works.

### Evaluation user

The script needs an email/password account. **Google-only accounts cannot do a password grant** — even though they appear under Authentication → Users, they have no email/password identity, so Supabase rejects them with `Invalid login credentials`.

In **Supabase Dashboard → Authentication → Users → Add user → Create new user** (not "Invite"), create a dedicated test user (e.g. `eval@example.com`, or a Gmail alias like `yourname+eval@gmail.com`) with a password and **Auto Confirm User** ticked (required when the project's email auto-confirm is off). Then add to `apps/web/.env.local`:

```dotenv
EVAL_EMAIL=eval@example.com
EVAL_PASSWORD=your-eval-user-password
```

Alternatively, set `EVAL_ACCESS_TOKEN` to a valid access token and skip the email/password variables. (Using a separate eval user keeps the 30 fixture fixes out of your main account.)

### Run the evaluation

1. Start the backend: `npm run dev` (with `GEMINI_API_KEY`, Supabase URL/publishable key, and the evaluation variables).
2. Seed and evaluate:

   ```bash
   node scripts/evaluate-search.mjs --seed
   ```

   The first run creates 30 fixes (each calls Gemini to generate an embedding, so expect roughly a minute) and then runs 90 searches. The script automatically waits when it hits the 60 requests/minute rate limit.

3. Expected output ends with a table, `PASS: Hybrid beats at least one baseline ...`, and `Hybrid found every expected fix in its Top-3` (or a list of misses). Exit code is `0` on PASS and `1` on FAIL.
4. To remove the fixture fixes created by that run afterwards:

   ```bash
   node scripts/evaluate-search.mjs --seed --cleanup
   ```

   Existing fixture fixes are reused; `--cleanup` only removes fixes created during the current run.

5. `node scripts/evaluate-search.mjs --help` lists options and environment variables.

### Recorded evaluation run (2026-12-25)

Run against a dedicated Supabase email/password eval user with all 30 fixture fixes seeded into that account via `node scripts/evaluate-search.mjs --seed` (Gemini `gemini-embedding-001`, 768-dim embeddings, `limit: 10`):

| Search mode  | Top-1          | Top-3          |
| ------------ | -------------- | -------------- |
| Keyword only | 18/30 (60.0%)  | 18/30 (60.0%)  |
| Vector only  | 30/30 (100.0%) | 30/30 (100.0%) |
| Hybrid       | 30/30 (100.0%) | 30/30 (100.0%) |

`PASS: Hybrid beats at least one baseline (keyword-only) on Top-1 or Top-3 accuracy.` Hybrid found every expected fix in its Top-3.

How to read these numbers:

- The 30 fixture fixes and 30 queries are hand-written for this project, so this is a regression check and pipeline sanity check, not a published IR benchmark. Many queries stay close to the fixture wording, which is why vector-only also reaches 30/30.
- The clear, repeatable signal is that keyword-only misses paraphrased queries (18/30), while vector and hybrid recover all 30.
- Hybrid matched vector-only at 30/30 here; it did **not** exceed vector-only on this fixture set. Report the result honestly as "hybrid beat the keyword-only baseline and matched vector-only".
- Re-run on the same fixture set after any ranking, embedding, or query-change work: `node scripts/evaluate-search.mjs` (add `--seed` if fixtures were cleaned up).

### Verify click tracking

1. Run a search in the extension and click **Copy** or **Open source** on a result.
2. In **Supabase → Table Editor → search_events**, the newest row should contain the query, the returned `result_ids`, and `clicked_id` set to the chosen fix (its `created_at` should be recent).
3. Clicking a different result from the same search updates `clicked_id` on that same search row.

```sql
select id, query, result_ids, clicked_id, created_at
from public.search_events
order by created_at desc
limit 5;
```

### Manual acceptance checks

1. Sign in at `/dashboard`; your saved fixes appear with loading then list states.
2. Select a tag and a domain; the list narrows correctly, `Showing X of Y fixes` updates, and **Clear filters** restores everything.
3. Edit a fix (e.g. change its title and tags); save; the card and filter options update. Submit an empty title or invalid URL and confirm the error message appears.
4. Delete a fix: **Delete** opens the confirmation; **Delete fix** removes it; **Cancel** keeps it.
5. `/settings` → **Download JSON export** downloads `fixrecall-export-YYYY-MM-DD.json`; the file contains `exportedAt` and all current fixes.
6. Make an export, then try **Delete my account** on a disposable test user (button stays disabled until `DELETE` is typed). Confirm the user disappears from Supabase Authentication → Users, its rows disappear from `fixes` and `search_events`, and the browser lands on `/login?deleted=1` with a notice.
7. Temporarily remove `SUPABASE_SECRET_KEY` and try deleting a disposable account: expect a clear "not configured" message and no deletion.
8. With the backend stopped, open `/dashboard`: the error card with **Retry** appears; start the backend and retry.
9. Run the evaluation script and confirm the printed table shows hybrid beating at least one baseline.

### Automated checks

- Backend: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.
- Frontend: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.

---

## 4. What's next

Phase 6 focuses on quality and polish: unit tests for chunking/ranking/validation, API tests for auth and RLS, Playwright tests on the dashboard, a GitHub Actions pipeline for lint/type-check/tests, a free scheduled workflow that keeps the Supabase project awake, plus UI cleanup, dark mode, empty-state wording, and accessibility basics.
