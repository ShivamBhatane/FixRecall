# Phase 2 — Database and Login

_Completed across the `backend` branch (SQL migrations, RLS, dashboard login, API token helper) and the `frontend` branch (Google sign-in in the side panel)._

## In simple terms

Phase 2 gives FixRecall real accounts and a private database:

- **Sign in with Google in the extension.** Open the side panel, click **Continue with Google**, and a secure Chrome window finishes the login. Your email appears in the side panel and you stay signed in when you reopen the panel or restart Chrome. **Sign out** returns to the login screen.
- **Sign in with Google on the dashboard.** The Next.js dashboard at `http://localhost:3000` sends you to `/login`, completes the Google flow, and shows your account on `/dashboard`.
- **One account everywhere.** The extension and dashboard use the same Supabase project, so the same Google account works in both.
- **Private data by default.** Two database tables hold saved fixes and search history. Database rules called **Row Level Security** make sure each account can only read or change its own rows — not anyone else's.
- **A door check for every API route.** A small helper checks the login token on each protected API request and rejects missing, forged, or expired tokens with a clear JSON error.
- **Nothing is synced to the cloud yet.** In Phase 2, saved fixes still live in Chrome's local storage. Moving them to Supabase happens in Phase 3.

## What was built

### Backend branch (`backend`)

#### 1. SQL migrations (`supabase/migrations/`)

`20261221000000_create_core_tables.sql`:

- Enables **pgvector** (`extensions.vector`).
- Creates `public.fixes` with `id`, `user_id` (foreign key to `auth.users`, cascade delete on account deletion), `title`, `error_text`, `solution_text`, `note`, `source_url`, `source_domain`, `tags text[]`, `embedding vector(768)`, `created_at`, `updated_at`.
- Creates `public.search_events` with `id`, `user_id`, `query`, `result_ids uuid[]`, `clicked_id`, `created_at`.
- Adds a generated `search_vector tsvector` column on `fixes` weighting title (A), error text (B), solution text (C), and note (D).
- Adds indexes:
  - HNSW cosine vector index on `embedding`
  - GIN full-text index on `search_vector`
  - GIN index on `tags`
  - plain `user_id` indexes and `(user_id, created_at desc)` indexes for fast per-user listing
- Adds a trigger that updates `fixes.updated_at` on every update.
- Adds check constraints mirroring the shared Zod rules: non-blank title, at least an error or solution, non-blank search query, at most 10 tags.

`20261221000100_enable_rls.sql`:

- Enables Row Level Security on `fixes` and `search_events`.
- Revokes all table privileges from `anon` and grants select/insert/update/delete to `authenticated`.
- Creates separate `select`, `insert`, `update`, and `delete` policies for each table, all restricted `to authenticated` and requiring `(select auth.uid()) = user_id`. Update policies check both the existing row and the new row, so a user cannot reassign a row to another account.

`supabase/tests/rls_isolation.sql`:

- A self-contained SQL test meant to be run in the Supabase SQL Editor after two test accounts have signed in.
- Runs in one transaction that ends with `rollback`, so no test rows remain.
- Seeds one fix and one search event for account A and account B while acting as each authenticated user (`set local role authenticated` + `request.jwt.claims`).
- Asserts that A sees only its own rows, cannot update/delete/insert rows for B, and that B has the same guarantees against A. It also verifies that the anonymous role cannot read either table.
- Any violation raises a `FAIL:` exception; success prints `PASS:` notices and a final result row.

#### 2. Token-verification helper (`apps/web/lib/api-auth.ts`)

- `authenticateRequest(request)` is the single guard for API routes.
- Extracts `Authorization: Bearer <token>`; rejects missing or malformed headers with `401 unauthorized`.
- Calls `verifySupabaseAccessToken(token)`, which uses `supabase.auth.getClaims(token)` to verify the JWT. On new Supabase projects with asymmetric signing keys this checks the signature against the project's JWKS; symmetric-key projects fall back to the Auth server.
- Returns `{ ok: true, user: { id, email }, token }` or `{ ok: false, response }` using one error shape everywhere: `{ "error": { "code": "...", "message": "..." } }`.
- Maps configuration errors to `500 server_not_configured` and verification outages to `503 auth_unavailable`.
- `createAuthenticator(verifyToken)` is exported so the logic can be unit tested without a live Supabase project.
- `app/api/me/route.ts` is a minimal protected route using the helper. The dashboard's **Protected route check** card closes the loop in the browser: session token → `Authorization: Bearer` → `/api/me` → verified user.

#### 3. Dashboard login (`apps/web`, Next.js 16 App Router)

- `lib/supabase/config.ts` reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and throws a clear configuration error when missing. `isSupabaseConfigured()` lets the UI show setup instructions instead of crashing.
- `lib/supabase/client.ts` / `server.ts` create `@supabase/ssr` browser and cookie-based server clients.
- `proxy.ts` (Next.js 16's renamed middleware) calls `updateSession()` to refresh the Supabase session cookie and verify claims on page requests with `getClaims()`. It is a no-op when Supabase env vars are not set.
- `/login` is the dashboard login page. It renders a **Continue with Google** button and friendly configuration/error messages. It checks for an existing session and redirects signed-in users.
- `/auth/callback` exchanges the OAuth `code` for a session, logs failures, uses a safe redirect helper (only same-origin relative paths), and sends failures back to `/login?error=...`.
- `/dashboard` is a server component. It verifies the session with `getClaims()`, redirects unauthenticated visitors to `/login`, and shows the signed-in email, a sign-out button, status cards for auth/database/next phase, and the API token check.
- `.env.example` documents the two public variables; no secrets are required or committed.

### Frontend branch (`frontend`)

#### 1. Extension sign-in (`apps/extension`)

- Added the `identity` permission and `https://*.supabase.co/*` host permission.
- `lib/supabase.ts` creates a Supabase client configured with PKCE and a `chrome.storage.local` storage adapter, so the session and PKCE verifier persist across side panel closes and browser restarts.
- `lib/auth.ts` implements the flow:
  1. `supabase.auth.signInWithOAuth({ provider: 'google', skipBrowserRedirect: true })`
  2. `chrome.identity.launchWebAuthFlow({ url, interactive: true })`
  3. Parse `code` from the `https://<extension-id>.chromiumapp.org/auth/callback` callback
  4. `supabase.auth.exchangeCodeForSession(code)`
- `lib/oauth.ts` parses the callback URL and turns errors (cancelled popup, missing redirect URL, etc.) into friendly messages.
- `Entrypoints/sidepanel/components/LoginScreen.tsx` is the login screen; `App.tsx` gates the side panel behind auth, shows the signed-in email, adds **Sign out**, and leaves all Phase 1 local save/load behavior intact.
- `oauth.test.ts` unit tests cover callback parsing and error messages.

## Verification

Automated checks run locally on this machine:

| Check                             | Result                                                                 |
| --------------------------------- | ---------------------------------------------------------------------- |
| `frontend` branch: typecheck      | passed                                                                 |
| `frontend` branch: lint           | passed                                                                 |
| `frontend` branch: tests          | 27 passed (extension 20 + shared 7)                                    |
| `frontend` branch: format check   | passed                                                                 |
| `frontend` branch: build          | `.output/chrome-mv3` built                                             |
| `frontend` branch: browser smoke  | login screen renders with friendly "not configured" message            |
| `backend` branch: typecheck       | passed                                                                 |
| `backend` branch: lint            | passed                                                                 |
| `backend` branch: tests           | 27 passed (web 20 + shared 7)                                          |
| `backend` branch: format check    | passed                                                                 |
| `backend` branch: build           | Next.js production build succeeded (pages, API route, callback, proxy) |
| `backend` branch: dashboard smoke | `/login` config state renders; `/dashboard` redirects when signed out  |

### What still needs your Supabase and Google dashboards

The SQL test and real Google login cannot be executed from the repo alone — they
need your Supabase project and Google OAuth credentials. To finish the phase's
"Done when" criterion:

1. Run both migrations in **Supabase → SQL Editor**.
2. Enable the Google provider in Supabase with your Google Cloud OAuth client ID
   and secret, and add `http://localhost:3000/auth/callback` plus the extension's
   `https://<extension-id>.chromiumapp.org/auth/callback` to Supabase Redirect URLs.
3. Add public Supabase URL + publishable/anon key to `apps/web/.env.local` and
   `apps/extension/.env.local` (see each `.env.example`).
4. Sign in once with two Google test accounts (dashboard and/or extension).
5. Run `supabase/tests/rls_isolation.sql` in SQL Editor and confirm the `PASS`
   output without any `FAIL:` exception.

## Security notes

- Only the public Supabase URL and publishable/anon key are used in the extension
  and the dashboard's `NEXT_PUBLIC_*` variables. `service_role` / secret keys are
  never placed in either client app.
- The Google OAuth **client secret** belongs in the Supabase Auth provider settings
  only, not in this repo or a `.env.example`.
- `.env*` files (except `.env.example`) are ignored by `.gitignore`.
- Dashboard pages verify tokens with `getClaims()` (not `getSession()`); API routes
  verify Bearer tokens with `getClaims(token)`.
- RLS is enabled on both application tables and anonymous table privileges are
  revoked.
