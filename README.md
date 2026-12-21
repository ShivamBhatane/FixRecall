# FixRecall

A Chrome extension that remembers the fixes you find and helps you find them again by meaning.

> **Current status: Phase 2 complete (database, RLS, and login).**  
> This `backend` branch contains the Supabase SQL migrations, Row Level Security
> policies, the RLS isolation test, the Next.js dashboard login page, and the API
> token-verification helper. The extension side-panel login screen lives on the
> `frontend` branch. Saved fixes are still stored locally in Chrome until cloud
> sync arrives in Phase 3.

## What lives on this branch

```text
.
├── apps/
│   └── web/                              # Next.js 16 dashboard (App Router)
│       ├── app/
│       │   ├── page.tsx                  # redirects to /dashboard
│       │   ├── login/page.tsx            # Google sign-in page
│       │   ├── auth/callback/route.ts    # exchanges the OAuth code for a session
│       │   ├── dashboard/page.tsx        # signed-in account page
│       │   └── api/me/route.ts           # example protected route
│       ├── components/
│       │   ├── LoginPanel.tsx            # Continue with Google button + errors
│       │   ├── ApiCheckCard.tsx          # calls /api/me with the access token
│       │   ├── SignOutButton.tsx
│       │   └── Icons.tsx
│       ├── lib/
│       │   ├── api-auth.ts               # verifies Bearer tokens in API routes
│       │   ├── auth/{errors,redirect}.ts # callback error + safe redirect helpers
│       │   └── supabase/{config,client,server,proxy}.ts
│       ├── proxy.ts                      # refreshes Supabase session cookies
│       └── .env.example
├── packages/
│   └── shared/                           # shared Zod schemas
├── supabase/
│   ├── migrations/
│   │   ├── 20261221000000_create_core_tables.sql
│   │   └── 20261221000100_enable_rls.sql
│   └── tests/
│       └── rls_isolation.sql             # proves account A cannot read account B
├── docs/phases/
│   ├── phase-1-extension-skeleton.md
│   └── phase-2-database-and-login.md
├── eslint.config.js
├── tsconfig.base.json
└── package.json
```

The dashboard uses **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**,
**Supabase Auth (`@supabase/ssr`)**, and **Zod** (in `packages/shared`).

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

Requirements: Node.js 22+, a Supabase project, and a Google Cloud project for OAuth.

### 1. Run the SQL migrations

In the Supabase Dashboard, open **SQL Editor**, create a new query, and run the
migrations in filename order:

1. `supabase/migrations/20261221000000_create_core_tables.sql`
2. `supabase/migrations/20261221000100_enable_rls.sql`

Or use the Supabase CLI if you prefer (`supabase link` then `supabase db push`).
Both files are safe to re-run: tables/indexes use `IF NOT EXISTS` and policies are
replaced with `DROP POLICY IF EXISTS` + `CREATE POLICY`.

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
```

Use only the **public** publishable (or legacy anon) key here. Never put a
`service_role` / secret key in a `NEXT_PUBLIC_*` variable. Do not commit `.env.local`
— it is ignored by git.

```bash
npm run dev
```

Open <http://localhost:3000>. You will be redirected to `/login`, where
**Continue with Google** starts the Supabase OAuth flow and returns to
`/auth/callback`, then to `/dashboard`.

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

`GET /api/me` is a working protected route. The dashboard's **Protected route
check** card fetches the browser session's access token and calls `/api/me` with
it, so a successful sign-in shows **Token accepted** on the dashboard.

## Scripts

| Command                | What it does                            |
| ---------------------- | --------------------------------------- |
| `npm run dev`          | Start the dashboard at `localhost:3000` |
| `npm run build`        | Production build of the dashboard       |
| `npm run start`        | Serve the production build              |
| `npm run typecheck`    | Run strict TypeScript checks            |
| `npm run lint`         | Run ESLint                              |
| `npm run format`       | Format files with Prettier              |
| `npm run format:check` | Check formatting                        |
| `npm run test`         | Run Vitest unit tests                   |

## Phase write-ups

- [Phase 1 — Extension skeleton](docs/phases/phase-1-extension-skeleton.md)
- [Phase 2 — Database and login](docs/phases/phase-2-database-and-login.md)

## Next phase

Phase 3 adds `POST/GET/PATCH/DELETE /api/fixes` with Zod validation and the same
error format, Gemini embedding generation with retry/backoff, per-user rate
limiting, and replaces the extension's local storage with cloud sync.
