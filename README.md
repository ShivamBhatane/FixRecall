# FixRecall

A Chrome extension that remembers the fixes you find and helps you find them again by meaning.

> **Current status: Phase 7 repository work complete (launch kit; store submission pending).**  
> The `backend` branch contains the fixes CRUD API, meaning-based search with
> click logging, JSON export and account deletion endpoints, the fix-manager
> dashboard (`/dashboard`), the settings page (`/settings`), the public privacy
> policy page (`/privacy`), the search evaluation script
> (`scripts/evaluate-search.mjs`), the Phase 6 test/CI quality layer, and the
> Phase 7 policy/deployment docs. The extension side panel and Chrome Web Store
> launch assets live on the `frontend` branch. Old fixes saved locally in Chrome
> before Phase 3 are intentionally left untouched. Remaining launch steps are
> manual: deploy, submit to the store, record the demo video, and collect real
> tester feedback.

## What lives on this branch

```text
.
├── apps/
│   └── web/                              # Next.js 16 dashboard + API (App Router)
│       ├── app/
│       │   ├── page.tsx                  # redirects to /dashboard
│       │   ├── login/page.tsx            # Google sign-in page (+ account-deleted notice)
│       │   ├── privacy/page.tsx          # public privacy policy (no login, dark mode)
│       │   ├── auth/callback/route.ts    # exchanges the OAuth code for a session
│       │   ├── dashboard/page.tsx        # fix manager: filters, edit, delete
│       │   ├── settings/page.tsx         # JSON export + delete account
│       │   └── api/
│       │       ├── health/route.ts       # public keep-alive / uptime ping
│       │       ├── me/route.ts           # example protected route
│       │       ├── export/route.ts       # GET all fixes as a JSON download
│       │       ├── account/route.ts      # DELETE the signed-in account
│       │       ├── fixes/
│       │       │   ├── route.ts          # GET/POST saved fixes
│       │       │   └── [id]/route.ts     # PATCH/DELETE one fix
│       │       └── search/
│       │           ├── route.ts          # POST keyword/vector/hybrid search
│       │           └── click/route.ts    # POST record a result click
│       ├── e2e/                          # Playwright dashboard specs + auth helper
│       ├── components/
│       │   ├── AppHeader.tsx             # shared Dashboard/Settings header
│       │   ├── AccountCard.tsx           # signed-in email + sign out
│       │   ├── ThemeToggle.tsx           # persisted light/dark toggle
│       │   ├── FixManager.tsx            # fix list, tag/domain filters
│       │   ├── FixCard.tsx               # one fix, delete confirmation
│       │   ├── FixEditForm.tsx           # inline edit form
│       │   ├── SettingsPanel.tsx         # JSON export + delete account
│       │   ├── LoginPanel.tsx            # Continue with Google button + errors
│       │   ├── SignOutButton.tsx
│       │   └── Icons.tsx
│       ├── lib/
│       │   ├── api-auth.ts               # verifies Bearer tokens in API routes
│       │   ├── account/                  # export + delete-account logic
│       │   ├── api/errors.ts             # shared API error envelope helpers
│       │   ├── api/cors.ts               # extension CORS headers + preflight
│       │   ├── api/route.ts              # CORS-safe API route wrapper
│       │   ├── auth/{errors,redirect}.ts # callback error + safe redirect helpers
│       │   ├── dashboard/client-api.ts   # browser fetch client with bearer token
│       │   ├── embeddings/               # Gemini client, chunking, retries
│       │   ├── fixes/                    # handlers, service, repository, filter, mapping
│       │   ├── search/                   # handlers, service, repository, ranking, snippets
│       │   ├── rate-limit.ts             # simple per-user in-memory limiter
│       │   ├── privacy.ts                # support email for the privacy page
│       │   ├── theme.ts                  # theme resolution + pre-hydration script
│       │   └── supabase/{config,client,server,proxy,user-client}.ts
│       ├── proxy.ts                      # refreshes Supabase session cookies
│       └── .env.example
├── packages/
│   └── shared/                           # shared Zod schemas + API envelopes
├── scripts/
│   ├── evaluate-search.mjs               # Top-1/Top-3 evaluation for 3 search modes
│   ├── capture-dashboard-screenshots.mjs # refreshes docs/screenshots with masked data
│   └── search-eval-fixtures.json         # 30 fixture fixes + 30 queries
├── supabase/
│   ├── migrations/
│   │   ├── 20261221000000_create_core_tables.sql
│   │   ├── 20261221000100_enable_rls.sql
│   │   └── 20261225000000_search_functions.sql
│   └── tests/
│       └── rls_isolation.sql             # proves account A cannot read account B
├── .github/workflows/
│   ├── ci.yml                            # format, lint, type-check, tests, build, e2e
│   └── keep-alive.yml                    # weekly scheduled Supabase ping
├── docs/
│   ├── phases/
│   │   ├── phase-1-extension-skeleton.md
│   │   ├── phase-2-database-and-login.md
│   │   ├── phase-3-save-and-list-api.md
│   │   ├── phase-4-search.md
│   │   ├── phase-5-dashboard-and-evaluation.md
│   │   ├── phase-6-quality-and-polish.md
│   │   └── phase-7-launch.md
│   ├── deployment.md                     # Vercel/Supabase/Actions/store launch guide
│   └── screenshots/                      # login, dashboard (light/dark), settings, privacy
├── eslint.config.js
├── playwright.config.ts
├── tsconfig.base.json
├── PRIVACY.md                            # source text for /privacy
├── PHASE_6.md
├── PHASE_7.md
└── package.json
```

The dashboard uses **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**,
**Supabase Auth (`@supabase/ssr`)**, **Gemini embeddings**, and **Zod** (in
`packages/shared`). Tests use **Vitest** and **Playwright**.

## Architecture

```mermaid
flowchart LR
  subgraph Chrome["Chrome browser"]
    Page["Any web page<br/>highlight text + right-click"]
    Worker["Extension service worker<br/>context menu + page title"]
    Panel["Side panel (WXT + React)<br/>frontend branch"]
    Local["chrome.storage.local<br/>session + pending capture"]
    Page --> Worker --> Local --> Panel
  end

  subgraph Dashboard["Dashboard (Next.js 16, backend branch)"]
    UI["/login, /dashboard, /settings"]
    API["/api/fixes, /api/search,<br/>/api/search/click, /api/export,<br/>/api/account, /api/health"]
    UI -->|"same-origin fetch + cookie session"| API
    Panel -->|"Bearer access token"| API
  end

  subgraph Supabase["Supabase project"]
    Auth["Auth<br/>Google OAuth, password grant for tests"]
    DB[("Postgres + RLS<br/>fixes, search_events, pgvector")]
    SearchFn["SQL search functions<br/>keyword + vector"]
    Auth -->|"JWT claims / RLS auth.uid()"| DB
    API --> Auth
    API --> DB
    DB --> SearchFn
  end

  Gemini["Google Gemini API<br/>gemini-embedding-001 (768 dims)"]
  API -->|"embed on save + query"| Gemini
  CI["GitHub Actions CI<br/>lint, typecheck, test, build, Playwright"] --> Dashboard
  KeepAlive["Weekly keep-alive workflow"] --> API
  Admin["Auth Admin API<br/>delete account only"] -.->|"server-only SUPABASE_SECRET_KEY"| Auth
  API -.-> Admin
```

The extension and dashboard share the same Supabase account. The API routes
verify the Supabase bearer token on every request and create a token-scoped
Supabase client, so Row Level Security applies to every read and write. Only
`DELETE /api/account` uses a server-only admin key.

## Screenshots

| Login                                               | Dashboard (light)                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| ![FixRecall login page](docs/screenshots/login.png) | ![FixRecall dashboard in light mode](docs/screenshots/dashboard.png) |

| Dashboard (dark)                                                         | Settings                                                                                 |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| ![FixRecall dashboard in dark mode](docs/screenshots/dashboard-dark.png) | ![FixRecall settings page with export and delete account](docs/screenshots/settings.png) |

| Privacy policy                                                        |
| --------------------------------------------------------------------- |
| ![FixRecall public privacy policy page](docs/screenshots/privacy.png) |

Screenshots are captured from the production build (`npm run build` then
`npm run start`) by `node scripts/capture-dashboard-screenshots.mjs` using the
dedicated test account, with the email and account ID masked before saving.
Refresh them after any UI change with the production server running on
`http://localhost:3000`. The public privacy policy is at `/privacy` (source text in
[PRIVACY.md](PRIVACY.md)); login, dashboard, and settings footers link to it.

## Database design

Two tables live in the `public` schema:

| Table           | Purpose                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixes`         | A saved fix: `id`, `user_id`, `title`, `error_text`, `solution_text`, `note`, `source_url`, `source_domain`, `tags`, `embedding`, timestamps. |
| `search_events` | Search history for ranking evaluation: `id`, `user_id`, `query`, `result_ids`, `clicked_id`, `created_at`.                                    |

- `embedding` is `vector(768)` from **pgvector** (matches Gemini `gemini-embedding-001`
  with `outputDimensionality: 768`, used in Phase 3).
- Indexes: HNSW cosine index on `embedding`, GIN full-text index on a weighted
  `search_vector` generated from the text columns, GIN index on `tags`, plain and
  `(user_id, created_at desc)` indexes on both tables.
- `fixes.updated_at` is maintained by a trigger.
- **Row Level Security** is enabled on both tables. Policies allow the
  `authenticated` role to select/insert/update/delete only rows where
  `user_id = (select auth.uid())`; anonymous access is revoked.

## Setup

Requirements: Node.js 22+, a Supabase project, a Google Cloud project for OAuth,
and a Gemini API key from Google AI Studio (for Phase 3 embeddings and Phase 4
search).

### 1. Run the SQL migrations

In the Supabase Dashboard, open **SQL Editor**, create a new query, and run the
migrations in filename order:

1. `supabase/migrations/20261221000000_create_core_tables.sql`
2. `supabase/migrations/20261221000100_enable_rls.sql`
3. `supabase/migrations/20261225000000_search_functions.sql`

Or use the Supabase CLI if you prefer (`supabase link` then `supabase db push`).
All three files are safe to re-run: tables/indexes use `IF NOT EXISTS`, policies are
replaced with `DROP POLICY IF EXISTS` + `CREATE POLICY`, and search functions use
`CREATE OR REPLACE FUNCTION`.

### 2. Enable Google sign-in

1. In **Google Cloud Console → APIs & Services → OAuth consent screen**, configure
   an External consent screen. While it is in **Testing**, add both Google test
   accounts as test users.
2. Create an **OAuth client ID** of type **Web application** with the authorized
   redirect URI:
   `https://<your-project-ref>.supabase.co/auth/v1/callback`
3. In **Supabase Dashboard → Authentication → Providers → Google**, enable Google
   and paste that Client ID and Client Secret. (Store the secret only in Supabase;
   never put it in this repo or chat.)
4. In **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:3000`
   - **Redirect URLs:**
     - `http://localhost:3000/auth/callback` (dashboard login)
     - `https://<extension-id>.chromiumapp.org/auth/callback` (extension login —
       find `<extension-id>` at `chrome://extensions` after loading the extension)
     - Add your deployed dashboard callback URL (`https://<your-domain>/auth/callback`)
       when you deploy.

### 3. Configure and run the dashboard

```bash
npm install
```

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
GEMINI_API_KEY=your-gemini-api-key
```

Create the Gemini key at <https://aistudio.google.com/app/apikey>. It is a
**server-only secret**: keep it in `apps/web/.env.local` (and later in Vercel's
environment settings), never in the extension, never in git, and never in chat.
Restart `npm run dev` after changing it. An optional `GEMINI_EMBEDDING_MODEL`
overrides the default `gemini-embedding-001`. The public privacy page `/privacy`
shows the contact address from `NEXT_PUBLIC_SUPPORT_EMAIL` (defaults to
`support@example.com` for local development — replace it with a real monitored
inbox before submitting to the Chrome Web Store).

Two optional variables unlock Phase 5 features (see [PHASE_5.md](PHASE_5.md)):

```dotenv
# Server-only secret key (Supabase Dashboard -> Project Settings -> API Keys)
# used ONLY by DELETE /api/account. Never prefix it with NEXT_PUBLIC_.
SUPABASE_SECRET_KEY=your-supabase-secret-key

# Dedicated email/password Supabase user for scripts/evaluate-search.mjs.
EVAL_EMAIL=eval@example.com
EVAL_PASSWORD=your-eval-user-password
```

Use only the **public** publishable (or legacy anon) key for the Supabase variables
here. Never put a `service_role` / secret key in a `NEXT_PUBLIC_*` variable. Do not
commit `.env.local` — it is ignored by git.

```bash
npm run dev
```

Open <http://localhost:3000>. You will be redirected to `/login`, where
**Continue with Google** starts the Supabase OAuth flow and returns to
`/auth/callback`, then to `/dashboard`.

`/dashboard` is the fix manager: every saved fix is listed newest-first, with
tag and domain filters, inline editing, and delete confirmation. `/settings`
downloads all fixes as `fixrecall-export-YYYY-MM-DD.json` and deletes the account
after typing `DELETE` (requires `SUPABASE_SECRET_KEY`; without it the rest of the
dashboard still works and deletion shows a clear "not configured" message).

### 4. Create two test accounts and prove isolation

Sign in once with each of two Google test accounts (through the dashboard and/or the
extension). Then in **Supabase SQL Editor**, run the contents of
`supabase/tests/rls_isolation.sql`.

The script runs inside a transaction that is rolled back at the end, so no test
rows persist. It seeds rows for account A and account B, acts as each user with
`set local role authenticated` and `request.jwt.claims`, and checks that:

- account A sees only its own `fixes` and `search_events` rows;
- account A cannot update, delete, or spoof rows for account B;
- account B likewise cannot see or modify account A's rows;
- anonymous requests cannot read either table.

On success you will see `PASS` notices and the final row:

```text
PASS: RLS isolation verified for fixes and search_events (A <-> B, anon denied).
```

Any failure raises an exception starting with `FAIL:`.

By default the script picks the two oldest users in `auth.users`. If your project
has other accounts, uncomment the `set_config('test.user_a', ...)` /
`set_config('test.user_b', ...)` lines at the top and fill in two specific UUIDs
from **Authentication → Users**.

## Verifying the API token helper

`apps/web/lib/api-auth.ts` exports `authenticateRequest(request)` (and the
factory `createAuthenticator(verifyToken)` for tests):

```ts
import { authenticateRequest } from '@/lib/api-auth';

export async function GET(request: Request) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;

  // auth.user is { id, email } from verified JWT claims.
  return Response.json({ user: auth.user });
}
```

- It requires `Authorization: Bearer <access_token>`.
- It verifies the token with `supabase.auth.getClaims(token)` — signature-checked
  claims using the project's JWKS (or the Auth server for symmetric keys).
- Failures use one consistent JSON shape:
  `{ "error": { "code": "...", "message": "..." } }` with status 401/500/503.

`GET /api/me` remains a working protected example route; `/api/fixes`,
`/api/search`, `/api/export`, and `/api/account` follow the same
`authenticateRequest` pattern.

## Fixes API (Phase 3)

Every route requires `Authorization: Bearer <supabase_access_token>`. Each request
creates a Supabase client scoped to that token, so Row Level Security applies to
every read and write. No `service_role` key is used.

| Method   | Route             | Success                | What it does                                                                        |
| -------- | ----------------- | ---------------------- | ----------------------------------------------------------------------------------- |
| `GET`    | `/api/fixes`      | `200 { fixes: Fix[] }` | Lists the signed-in user's fixes, newest first.                                     |
| `POST`   | `/api/fixes`      | `201 { fix }`          | Validates a draft, generates a 768-dim Gemini embedding, and stores the row.        |
| `PATCH`  | `/api/fixes/[id]` | `200 { fix }`          | Partially updates a fix; re-embeds only if title, error, solution, or note changed. |
| `DELETE` | `/api/fixes/[id]` | `204` (empty body)     | Deletes one of the user's fixes.                                                    |

`POST` accepts the shared `fixDraftSchema` fields: `title` (required), `errorText`,
`solutionText`, `note`, `sourceUrl`, `sourceDomain`, and `tags`. `PATCH` accepts any
non-empty subset. Responses use the camelCase `Fix` shape from `@fixrecall/shared`
and never include the embedding vector.

Cross-origin requests from Chrome extension pages (`chrome-extension://<id>` origins) are
allowed on the fixes API so the side panel can call `http://localhost:3000` directly:
`OPTIONS` preflight requests return `204` with `Access-Control-Allow-Origin`,
`Access-Control-Allow-Methods`, `Access-Control-Allow-Headers`, and
`Access-Control-Max-Age`, and all route responses (including errors) echo the allowed
origin. Only `chrome-extension://` origins are allowed — web origins get no CORS
headers — and authentication still requires the Bearer token. The implementation lives
in `lib/api/cors.ts`, and `proxy.ts` skips `/api/*` so the dashboard cookie-session
middleware does not interfere with token-authenticated API calls.

Failures always use the same envelope, `{ "error": { "code", "message", "details?" } }`:

| Status | Codes                                                               | When                                                                       |
| ------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `400`  | `validation_error`, `invalid_json`, `invalid_id`                    | Bad body, invalid fields/UUID, or an update that leaves no error/solution. |
| `401`  | `unauthorized`                                                      | Missing, malformed, or expired token.                                      |
| `404`  | `not_found`                                                         | Fix does not exist or belongs to another user.                             |
| `429`  | `rate_limited`                                                      | More than 60 requests per minute for one user; includes `Retry-After`.     |
| `500`  | `server_not_configured`, `internal_error`                           | Missing server env or an unexpected failure.                               |
| `503`  | `embedding_unavailable`, `database_unavailable`, `auth_unavailable` | Temporary provider/network/database failure.                               |

### Embeddings and rate limiting

- `lib/embeddings/gemini.ts` calls Gemini's `embedContent` REST API with
  `gemini-embedding-001`, `taskType: RETRIEVAL_DOCUMENT`, and
  `outputDimensionality: 768` to match the `fixes.embedding vector(768)` column.
- The embedding text combines title, error, solution, and note. Long text is split
  into chunks of about 6,000 characters with a 400-character overlap; chunk vectors
  are averaged and normalized into one unit-length vector.
- Retryable failures (`429`, `408`, `5xx`, network errors, invalid payloads) use
  exponential backoff with jitter for up to 4 attempts, honoring `Retry-After`
  (capped at 8 seconds). Non-retryable `4xx` errors fail immediately. If embedding
  still fails, nothing is saved and the API returns `503 embedding_unavailable`.
- `lib/rate-limit.ts` is a simple fixed-window in-memory limiter keyed by verified
  user ID (60 requests/minute). It is per server instance and resets on restart.

### Checking the Phase 3 flow locally

1. Add `GEMINI_API_KEY` to `apps/web/.env.local` and start `npm run dev`.
2. Build/reload the extension from the `frontend` branch (see its README for
   `WXT_PUBLIC_API_BASE_URL=http://localhost:3000`).
3. Sign in, save a fix, then confirm in **Supabase → Table Editor → fixes** that the
   row exists and `embedding` is a 768-value vector.
4. Sign in with the same Google account in another Chrome profile: the fix should
   appear. Sign in with the other test account: it should not.

## Search API (Phase 4)

`POST /api/search` finds the signed-in user's fixes by meaning and exact words.
Every request requires `Authorization: Bearer <supabase_access_token>`, is rate
limited per user, and uses the same extension CORS and error envelope rules as
the fixes API.

Request body (`searchRequestSchema`):

```json
{ "query": "browser refuses my API call with login", "limit": 10, "mode": "hybrid" }
```

- `query`: required, trimmed, 1–500 characters.
- `limit`: optional, 1–25, default 10.
- `mode`: optional `hybrid` (default), `keyword`, or `vector` (for evaluation).

Success: `200 { results: SearchResult[], searchId: string | null }` where each
result has `id`, `title`, `snippet`, `errorText`, `solutionText`, `sourceDomain`,
`sourceUrl`, `tags`, `createdAt`, and `score`. Results are ordered by Reciprocal
Rank Fusion (`1 / (60 + rank)`, summed across the keyword and vector lists), and
snippets are built around the most query-relevant text with a bounded excerpt.
Each search also inserts a best-effort row into `search_events` and returns its
id as `searchId` (`null` if logging failed, in which case results are still
returned).

How it works:

- **Keyword search** (`search_fixes_keyword`) uses the weighted `search_vector`
  column with `websearch_to_tsquery('english', ...)` and `ts_rank_cd`, plus
  case-insensitive substring matching so exact error codes are found.
- **Vector search** (`search_fixes_vector`) embeds the query with Gemini
  (`taskType: RETRIEVAL_QUERY`) and orders the user's non-null embeddings by
  cosine distance. Query embeddings are cached in memory for 5 minutes
  (100 entries max).
- Both SQL functions are `security invoker`, filter by `p_user_id` and
  `auth.uid()`, and are executable only by `authenticated`, so RLS remains the
  primary guard.
- If Gemini fails or is not configured in `hybrid` mode, the API logs a warning
  and returns keyword-only results instead of failing. Database failures still
  return `503 database_unavailable`; a vector-only request with a failed
  embedding returns `503 embedding_unavailable`.
- Pure ranking logic lives in `apps/web/lib/search/ranking.ts` and snippet
  building in `apps/web/lib/search/snippet.ts`, both unit tested.

### Checking the Phase 4 flow locally

1. Run `supabase/migrations/20261225000000_search_functions.sql` in Supabase.
2. Keep `npm run dev` running with `GEMINI_API_KEY` set.
3. Reload the rebuilt extension and save a CORS-related fix.
4. Search **"browser refuses my API call with login"** and confirm the CORS fix
   appears; search an exact error code and confirm it matches too.
5. See [PHASE_4.md](PHASE_4.md) for the full verification checklist.

## Dashboard, click tracking & evaluation API (Phase 5)

### Click tracking

`POST /api/search/click` accepts `{ "searchId": "<uuid>", "clickedId": "<uuid>" }`
(the `searchClickRequestSchema`) with the same bearer auth, rate limiting, CORS,
and error envelope as the other routes. It updates `search_events.clicked_id`
only when the row belongs to the caller and `result_ids` contains `clickedId`.
It returns `204` on success, `404 not_found` when no matching search row/result
exists, and `400 validation_error` for invalid input. The extension calls it
fire-and-forget after **Copy** or **Open source**, so tracking never blocks the
UI and a failure is ignored. Look for rows in **Supabase → Table Editor →
search_events**.

### Export and account deletion

| Method   | Route          | Success                            | What it does                                                                                   |
| -------- | -------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET`    | `/api/export`  | `200 { exportedAt, fixes: Fix[] }` | Lists all of the caller's fixes (RLS enforced) with `Content-Disposition: attachment`.         |
| `DELETE` | `/api/account` | `204` (empty body)                 | Deletes the caller's Supabase Auth user; `fixes` and `search_events` cascade via foreign keys. |

- `/api/export` sets `Cache-Control: no-store`; errors are the shared envelope.
- `/api/account` authenticates the bearer token first and takes the user ID only
  from verified claims. It calls `supabase.auth.admin.deleteUser(userId)` through
  a server-only admin client using `SUPABASE_SECRET_KEY` (never `NEXT_PUBLIC_`).
  Missing config returns `500 server_not_configured`; an Admin API failure returns
  `503 account_deletion_failed`. This is the only route that uses a secret key;
  every other route stays scoped to the caller's token.
- After deletion the Settings UI signs out locally and lands on `/login?deleted=1`,
  where a confirmation notice is shown.

### Search evaluation

`scripts/evaluate-search.mjs` measures search quality against
`scripts/search-eval-fixtures.json` (30 realistic fixes and 30 realistic queries,
each mapped to the fix it should find):

```bash
node scripts/evaluate-search.mjs --seed          # create missing fixture fixes, then evaluate
node scripts/evaluate-search.mjs --seed --cleanup # also delete fixtures created by this run
node scripts/evaluate-search.mjs --help
```

- Signs in with `EVAL_EMAIL` / `EVAL_PASSWORD` against Supabase's password grant
  (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), or uses
  `EVAL_ACCESS_TOKEN` directly. Variables can live in the shell or in
  `apps/web/.env.local`. Create the eval user in **Supabase → Authentication →
  Users → Add user** with **Auto Confirm User** enabled (Google-only accounts
  cannot do a password grant; a dedicated user keeps fixtures out of your main
  account).
- Matches existing fixture fixes in the eval account by exact title; `--seed`
  creates the missing ones through `POST /api/fixes` (each calls Gemini for an
  embedding). `--cleanup` removes only fixes created in that run.
- Runs every query in `keyword`, `vector`, and `hybrid` modes with `limit: 10`,
  retries automatically after `429` using `Retry-After` (the limiter allows 60
  requests/minute per user), and prints Top-1 / Top-3 accuracy per mode.
- Exits `0` with `PASS` only when **hybrid beats keyword-only or vector-only** on
  Top-1 or Top-3 accuracy; otherwise prints `FAIL` and the hybrid misses and exits `1`.
- `FIXRECALL_API_URL` overrides the default `http://localhost:3000`.

**Recorded result (2026-12-25, 30 queries, `limit: 10`):** keyword-only **18/30
(60.0%)** Top-1/Top-3, vector-only **30/30 (100.0%)**, hybrid **30/30 (100.0%)** —
hybrid beats the keyword-only baseline and ties vector-only. See
[PHASE_5.md](PHASE_5.md#recorded-evaluation-run-2026-12-25) for the setup and caveats.

See [PHASE_5.md](PHASE_5.md) for the full walkthrough and acceptance checklist.

## Quality and polish (Phase 6)

### Automated test coverage

- **Unit tests (Vitest):** 174 web tests + 20 shared tests cover embedding text
  chunking (`lib/embeddings/text.test.ts`), Gemini retry/failure handling,
  search ranking and snippets, Zod fix/search validation, CRUD/search/account
  handlers and services, CORS, redirect safety, rate limiting, and theme
  resolution. Run with `npm run test`.
- **API tests:** route tests for every endpoint, plus
  `apps/web/app/api/route-security.test.ts`, which checks that all protected
  routes (`/api/me`, `/api/fixes`, `/api/fixes/[id]`, `/api/search`,
  `/api/search/click`, `/api/export`, `/api/account`) reject missing and
  non-Bearer credentials with the shared `401 unauthorized` envelope.
- **Row Level Security:** `supabase/tests/rls_isolation.sql` proves account A
  cannot read or modify account B's rows and anonymous access is denied. Run it
  in the Supabase SQL Editor after creating two test accounts (see Setup).
- **Playwright dashboard tests:** `apps/web/e2e/dashboard.spec.ts` (6 specs) covers the
  login screen, persisted light/dark toggle, signed-out redirect, public privacy
  policy page, empty-state wording, keyboard skip link, tag/domain filtering,
  inline edit with reload persistence, delete confirmation, JSON export, and the
  typed `DELETE` account-deletion guard. Tests create their own fix through the API
  and remove it afterwards; they never delete the test account.
- **Health endpoint:** `GET /api/health` is a public, `no-store` keep-alive probe.
  It pings Supabase Auth `/auth/v1/health` and PostgREST
  `/rest/v1/fixes?select=id&limit=1` and returns `200` when both are reachable
  or `503` with `status: "degraded" | "not_configured"`. Unknown/anonymous
  PostgREST responses (such as RLS `401`) still count as reachable, so no
  secret key is exposed.

#### Running Playwright locally

`playwright.config.ts` starts `npm run dev` automatically (or reuses a server
already on `http://localhost:3000`). Locally it drives the installed Google
Chrome via `channel: 'chrome'`; override with `PLAYWRIGHT_CHANNEL` if needed.

The authenticated specs sign in with Supabase's password grant for a dedicated
test user and inject the resulting Supabase SSR session cookie. Add these to
`apps/web/.env.local` (or the shell):

```dotenv
E2E_EMAIL=e2e@example.com
E2E_PASSWORD=your-e2e-user-password
```

`E2E_EMAIL`/`E2E_PASSWORD` fall back to `EVAL_EMAIL`/`EVAL_PASSWORD`, so the
Phase 5 evaluation user works too; prefer a separate dedicated user for CI.
Google-only accounts cannot use the password grant. Without these variables the
authenticated tests self-skip with an explanatory message while the public
login/theme/redirect checks still run.

```bash
npm run test:e2e        # runs the Playwright specs
npx playwright test --ui  # optional interactive runner
```

### GitHub Actions CI

`.github/workflows/ci.yml` runs on every push and pull request to `main`,
`backend`, and `frontend`:

1. `npm ci`
2. `npm run format:check`, `npm run lint`, `npm run typecheck`
3. `npm run test` (web + shared Vitest suites)
4. `npm run build`
5. Installs Playwright Chromium and runs `npm run test:e2e` when
   `playwright.config.ts` exists (the frontend branch builds the extension, so
   its workflow skips the dashboard E2E steps)
6. Uploads the Playwright report on failure as a workflow artifact

Add these repository **Actions secrets** so the authenticated dashboard specs
run in CI; without them CI stays green but those specs skip:

| Secret                                 | Purpose                                   |
| -------------------------------------- | ----------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL (public)             |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key (public)    |
| `GEMINI_API_KEY`                       | Server-only Gemini key for the dev server |
| `E2E_EMAIL`                            | Dedicated email/password test account     |
| `E2E_PASSWORD`                         | Password for that test account            |

Never commit these values. The CI workflow runs on both `backend` and
`frontend`; the difference is the checked-out app (dashboard vs extension).

### Weekly keep-alive workflow

Free Supabase projects pause after a week without activity.
`.github/workflows/keep-alive.yml` runs every Monday at `06:00 UTC` (and on
manual `workflow_dispatch`):

1. If the repository variable `FIXRECALL_API_URL` is set (for example
   `https://fixrecall.vercel.app`), it calls `GET <FIXRECALL_API_URL>/api/health`
   with curl retries. The health route in turn pings Supabase Auth and
   PostgREST.
2. If the variable is not set, it falls back to pinging
   `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/health` and `/rest/v1/fixes` directly
   using the repository secrets `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. If neither is configured, the job logs a GitHub Actions notice and exits
   cleanly without failing.

Set **Settings → Secrets and variables → Actions → Variables** →
`FIXRECALL_API_URL` once the backend is deployed. No secret values are printed
in logs.

### UI cleanup, dark mode, and accessibility

- **Dark mode:** `apps/web/lib/theme.ts` resolves a saved `fixrecall-theme`
  preference (falling back to the OS `prefers-color-scheme`), and
  `ThemeToggle.tsx` is available in the dashboard/settings header and on the
  login page. A tiny inline script in `app/layout.tsx` applies the class before
  hydration so there is no light flash. The palette uses slate/indigo/violet
  with translucent surfaces rather than a flat grayscale inversion.
- **UI cleanup:** consistent rounded cards, slate borders, indigo primary
  actions, compact labeled filters, and clearer state messages across login,
  dashboard, edit form, and settings.
- **Empty-state wording:** saved-fixes empty state now explains the three-step
  path from opening the side panel to saving a fix; no-match and no-search-result
  states suggest what to try next; empty tag/domain filters offer a one-click
  **Clear filters**.
- **Accessibility basics:** skip-to-content link on dashboard/settings,
  semantic landmarks (`header`, `main`, `nav`, `section`, `article`), labeled
  form fields and filters, `aria-current` navigation, `aria-labelledby` cards
  and headings, `role="status"` / `role="alert"` / `role="alertdialog"` live
  feedback, visible focus rings, cursor and opacity disabled states, and a
  `prefers-reduced-motion` rule that disables animations.
- **Design screenshots:** login, dashboard (light + dark), and settings images
  live in `docs/screenshots/` and are embedded above.

See [PHASE_6.md](PHASE_6.md) for the full walkthrough and acceptance checklist.

## Launch and privacy (Phase 7)

### Public privacy policy

`/privacy` (`apps/web/app/privacy/page.tsx`) is a public, prerendered page that
needs no login and links back to sign in. It is linked from the footers of
`/login`, `/dashboard`, and `/settings`. It explains:

- account data received from Google sign-in through Supabase (email, user ID);
- saved fixes, tags, source URL/domain, timestamps, and generated embeddings;
- search queries, returned result IDs, and clicked result IDs;
- local browser storage in the extension (`chrome.storage.local`) and dashboard
  (Supabase cookies + `localStorage` theme);
- what is sent to Google Gemini (`gemini-embedding-001`), including the free-tier
  data-use caveat and a warning not to save secrets;
- subprocessors (Supabase, Google, Vercel), retention, JSON export, and account
  deletion from Settings.

The policy source text lives in [PRIVACY.md](PRIVACY.md). The contact email shown
on the page comes from `NEXT_PUBLIC_SUPPORT_EMAIL` (fallback
`support@example.com` until you set a real inbox before store submission).

### Production deployment and store submission

Follow [docs/deployment.md](docs/deployment.md) for the full launch checklist, with
no purchased domain required (a free Vercel URL works):

1. Confirm the Supabase migrations are applied; configure Google OAuth and add the
   deployed dashboard `/auth/callback` plus extension
   `https://<extension-id>.chromiumapp.org/auth/callback` URLs to Supabase Redirect
   URLs.
2. Deploy `apps/web` to Vercel with `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`,
   and `NEXT_PUBLIC_SUPPORT_EMAIL`.
3. Set the GitHub Actions secrets (`E2E_EMAIL`, `E2E_PASSWORD`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `GEMINI_API_KEY`) and repository variable `FIXRECALL_API_URL`.
4. On the `frontend` branch, build the extension against the deployed HTTPS API
   origin, verify the manifest hosts, and run `npm run zip` for the store/review
   zip.
5. Use the `frontend` branch `docs/store/` listing copy, permission justifications,
   privacy-practices answers, 1280x800 screenshots + promo tile, tester guide,
   feedback form, and 60-second demo-video script to complete the Chrome Web Store
   submission.

### Still external after this branch

Deploy the app, pay the one-time Chrome Web Store developer fee, submit the
extension and answer review feedback, record the demo video, share the review zip
with 10-20 developers, and collect real feedback. Done when the extension is live
or in review, the demo video exists, and real feedback is collected.

See [PHASE_7.md](PHASE_7.md) and
[docs/phases/phase-7-launch.md](docs/phases/phase-7-launch.md).

## Scripts

| Command                                          | What it does                                             |
| ------------------------------------------------ | -------------------------------------------------------- |
| `npm run dev`                                    | Start the dashboard at `localhost:3000`                  |
| `npm run build`                                  | Production build of the dashboard                        |
| `npm run start`                                  | Serve the production build                               |
| `npm run typecheck`                              | Run strict TypeScript checks                             |
| `npm run lint`                                   | Run ESLint                                               |
| `npm run format`                                 | Format files with Prettier                               |
| `npm run format:check`                           | Check formatting                                         |
| `npm run test`                                   | Run Vitest unit tests (web + shared)                     |
| `npm run test:e2e`                               | Run Playwright dashboard tests (auto-starts dev server)  |
| `node scripts/evaluate-search.mjs --seed`        | Seed fixtures and evaluate keyword/vector/hybrid search  |
| `node scripts/capture-dashboard-screenshots.mjs` | Refresh `docs/screenshots/` with masked dashboard images |

## Phase write-ups

- [Phase 1 — Extension skeleton](docs/phases/phase-1-extension-skeleton.md)
- [Phase 2 — Database and login](docs/phases/phase-2-database-and-login.md)
- [Phase 3 — Save and list API](docs/phases/phase-3-save-and-list-api.md)
- [Phase 4 — Meaning-based search](docs/phases/phase-4-search.md)
- [Phase 5 — Dashboard and evaluation](docs/phases/phase-5-dashboard-and-evaluation.md)
- [Phase 6 — Quality and polish](docs/phases/phase-6-quality-and-polish.md)
- [Phase 7 — Launch and privacy](docs/phases/phase-7-launch.md)

The extension side panel, Chrome Web Store listing copy, permission justifications,
store screenshots, tester guide, feedback form, and demo-video script live on the
`frontend` branch.
