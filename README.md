# FixRecall

A Chrome extension and web dashboard that remember the fixes you find and help you find them again by meaning.

> **Current status: Phase 7 repository work complete — launch kit ready; store submission pending.**  
> The extension side panel signs in with Google, saves fixes through the backend
> `/api/fixes` API, syncs them to Supabase, and searches by meaning via
> `POST /api/search` with click tracking. The Next.js dashboard manages saved
> fixes, supports JSON export and account deletion, and serves the public privacy
> policy at `/privacy`. Phase 6 added tests, CI, a keep-alive workflow, and
> persisted dark mode. Phase 7 added the Chrome Web Store launch kit: listing copy,
> permission justifications, privacy-practices answers, store-sized screenshots
> and promo tile, tester guide, feedback form, 60-second demo-video script, narrow
> release host permissions, deployment guide, and a shareable build zip. Remaining
> steps are manual: deploy, pay the store fee, submit, record the demo video, and
> collect real tester feedback.

## What works right now

- Google sign-in in the side panel using `chrome.identity.launchWebAuthFlow` and
  Supabase Auth PKCE.
- Session persisted in `chrome.storage.local`, so you stay signed in across side
  panel reopens and browser restarts. The signed-in email is shown with a **Sign
  out** button.
- Save fixes through the backend API:
  - highlight text, right-click → **Save to FixRecall**
  - side panel prefilled with the selection, page title, and URL
  - solution, personal note, tags, and source metadata
  - backend generates a Gemini embedding and stores the fix in Supabase
  - fixes load after sign-in and appear in any browser profile using the same
    account
- Meaning-based search from the top of the side panel:
  - results after a 350 ms pause in typing
  - hybrid ranking combines Gemini embeddings with exact words/error-code matching
  - highlighted snippets, tags, source metadata, keyboard navigation
    (**Arrow Up/Down**, **Enter**, **Escape**)
  - **Copy** copies the full solution; **Open source** opens the original page
  - both log result clicks to `POST /api/search/click` (fire-and-forget)
  - loading, no-results, and error-with-**Retry** states
- Web dashboard:
  - `/login` Google sign-in, `/dashboard` fix manager with tag and domain filters,
    inline editing, and delete confirmation
  - `/settings` JSON export of all fixes and permanent account deletion after
    typing `DELETE` (requires server-only `SUPABASE_SECRET_KEY`)
  - public `/privacy` policy page (no login, dark mode, linked from footer of
    login/dashboard/settings)
  - `GET /api/health` public keep-alive/uptime endpoint
- Light/dark theme on the extension side panel and dashboard, saved in local
  storage and following the OS color scheme on first launch with no light flash.
  Slate/indigo/violet palette.
- Accessibility basics across extension and dashboard: skip links, semantic
  landmarks, labeled fields with linked validation errors, `role="status"` /
  `role="alert"` feedback, visible focus rings, reduced-motion support.
- Old Phase 1/2 local-only fixes are intentionally left untouched in Chrome
  storage and are not shown or uploaded.
- Phase 7 launch kit (see [Launch and Chrome Web Store](#launch-and-chrome-web-store-phase-7)).

## Project structure

```text
.
├── apps/
│   ├── extension/                     # Chrome side panel (WXT + React + Tailwind)
│   │   ├── entrypoints/               # background service worker + sidepanel UI
│   │   ├── components/                # icons
│   │   ├── lib/                       # api client, auth, supabase, search, theme, ...
│   │   ├── public/icon/               # 16, 32, 48, 128 px icons
│   │   ├── .env.example
│   │   └── wxt.config.ts              # manifest; derives narrow host_permissions
│   └── web/                           # Next.js 16 dashboard + API (App Router)
│       ├── app/
│       │   ├── login/page.tsx         # Google sign-in (+ account-deleted notice)
│       │   ├── privacy/page.tsx       # public privacy policy
│       │   ├── auth/callback/route.ts # OAuth code exchange
│       │   ├── dashboard/page.tsx     # fix manager
│       │   ├── settings/page.tsx      # export + delete account
│       │   └── api/
│       │       ├── health/route.ts    # public keep-alive probe
│       │       ├── me/route.ts        # protected example route
│       │       ├── export/route.ts    # GET all fixes as JSON
│       │       ├── account/route.ts   # DELETE account (admin key, only here)
│       │       ├── fixes/             # GET/POST, PATCH/DELETE [id]
│       │       └── search/            # POST search, POST click
│       ├── e2e/                       # Playwright dashboard specs + auth helper
│       ├── components/                # dashboard UI components
│       ├── lib/                       # embeddings, fixes, search, account, supabase, ...
│       ├── proxy.ts                   # refreshes Supabase session cookies
│       └── .env.example
├── packages/shared/                   # shared Zod schemas + API envelopes
├── supabase/
│   ├── migrations/                    # core tables, RLS, search functions
│   └── tests/rls_isolation.sql        # proves account A cannot read account B
├── scripts/
│   ├── evaluate-search.mjs            # Top-1/Top-3 eval for keyword/vector/hybrid
│   ├── search-eval-fixtures.json      # 30 fixture fixes + 30 queries
│   ├── capture-dashboard-screenshots.mjs
│   └── capture-store-screenshots.mjs
├── docs/
│   ├── deployment.md                  # production + store launch guide
│   ├── phases/                        # Phase 1-7 write-ups
│   ├── screenshots/                   # dashboard + extension + store/ assets
│   └── store/                         # listing, permissions, privacy, testers, demo
├── .github/
│   ├── workflows/{ci,keep-alive}.yml
│   └── ISSUE_TEMPLATE/feedback.yml
├── PHASE_6.md, PHASE_7.md, PRIVACY.md, README.md
├── playwright.config.ts
├── eslint.config.js
├── tsconfig.base.json
└── package.json
```

The extension uses **WXT** (Manifest V3), **React**, **TypeScript**, **Tailwind CSS
4**, **Zod**, and **Supabase JS**. The dashboard uses **Next.js 16**, **React 19**,
**TypeScript**, **Tailwind CSS 4**, **Supabase Auth (`@supabase/ssr`)**, **Gemini
embeddings**, and **Zod**. Tests use **Vitest** and **Playwright**.

## Architecture

```mermaid
flowchart LR
  subgraph Chrome["Chrome browser"]
    Page["Any web page<br/>highlight text + right-click"]
    Worker["Extension service worker<br/>context menu + page title"]
    Panel["Side panel (WXT + React)"]
    Local["chrome.storage.local<br/>session + pending capture<br/>localStorage: theme"]
    Page --> Worker --> Local --> Panel
  end

  subgraph Dashboard["Dashboard (Next.js 16)"]
    UI["/login, /dashboard, /settings, /privacy"]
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
  CI["GitHub Actions CI<br/>format, lint, typecheck, test, build, e2e"] --> Dashboard
  CI --> Panel
  KeepAlive["Weekly keep-alive workflow"] --> API
  Admin["Auth Admin API<br/>delete account only"] -.->|"server-only SUPABASE_SECRET_KEY"| Auth
  API -.-> Admin
```

The extension and dashboard share the same Supabase account. The API routes verify
the Supabase bearer token on every request and create a token-scoped Supabase
client, so Row Level Security applies to every read and write. Only
`DELETE /api/account` uses a server-only admin key. Cross-origin requests from
`chrome-extension://` origins are allowed by `lib/api/cors.ts`; web origins get no
CORS headers and still need the bearer token.

## Screenshots

### Dashboard

| Login                                               | Dashboard (light)                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| ![FixRecall login page](docs/screenshots/login.png) | ![FixRecall dashboard in light mode](docs/screenshots/dashboard.png) |

| Dashboard (dark)                                                         | Settings                                                                                 |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| ![FixRecall dashboard in dark mode](docs/screenshots/dashboard-dark.png) | ![FixRecall settings page with export and delete account](docs/screenshots/settings.png) |

| Privacy policy                                                        |
| --------------------------------------------------------------------- |
| ![FixRecall public privacy policy page](docs/screenshots/privacy.png) |

### Extension side panel

| Sign in                                                                     | Save a fix                                                             |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![FixRecall extension sign-in screen](docs/screenshots/extension-login.png) | ![FixRecall side panel save form](docs/screenshots/extension-save.png) |

| Saved fixes                                                                    | Dark mode                                                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| ![FixRecall side panel saved fixes list](docs/screenshots/extension-fixes.png) | ![FixRecall side panel in dark mode](docs/screenshots/extension-dark.png) |

### Chrome Web Store assets

| Save a fix                                                                         | Find by meaning                                                                                  |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| ![Store screenshot: save a fix](docs/screenshots/store/01-save-a-fix-1280x800.png) | ![Store screenshot: search by meaning](docs/screenshots/store/02-search-by-meaning-1280x800.png) |

| Dark mode                                                                        | Promo tile                                                                      |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![Store screenshot: dark mode](docs/screenshots/store/03-dark-mode-1280x800.png) | ![FixRecall 440x280 promo tile](docs/screenshots/store/promo-small-440x280.png) |

Screenshots are captured from production builds with the dedicated test account
and masked email/avatar/account ID (no Next dev badge). Refresh dashboard shots
with `node scripts/capture-dashboard-screenshots.mjs` from `npm run start`, and
store/extension shots with `npm run screenshots:store` (needs the extension build,
env files, and backend running on `http://localhost:3000`).

## Setup

Requirements: Node.js 22+, Chrome or Edge, a Supabase project, a Google Cloud
project for OAuth, and a Gemini API key from Google AI Studio.

### 1. Supabase database and auth

Run the migrations in `supabase/migrations/` in filename order (SQL Editor or
`supabase link` + `supabase db push`):

1. `20261221000000_create_core_tables.sql`
2. `20261221000100_enable_rls.sql`
3. `20261225000000_search_functions.sql`

All three are safe to re-run. Then configure Google sign-in:

1. In **Google Cloud Console → APIs & Services → OAuth consent screen**, configure
   an External consent screen. While in **Testing**, add your test accounts; for
   public launch, publish the app.
2. Create an **OAuth client ID** of type **Web application** with authorized
   redirect URI `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. In **Supabase Dashboard → Authentication → Providers → Google**, enable Google
   and paste the Client ID and Secret (keep the secret in Supabase only).
4. In **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:3000` locally, or your deployed URL.
   - **Redirect URLs:**
     - `http://localhost:3000/auth/callback` (local dashboard)
     - `https://<your-domain>/auth/callback` (deployed dashboard)
     - `https://<extension-id>.chromiumapp.org/auth/callback` for each extension ID
       (`chrome://extensions` for unpacked; store ID after first upload)

There are two tables in `public`:

| Table           | Purpose                                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixes`         | `id`, `user_id`, `title`, `error_text`, `solution_text`, `note`, `source_url`, `source_domain`, `tags`, `embedding vector(768)`, timestamps. |
| `search_events` | `id`, `user_id`, `query`, `result_ids`, `clicked_id`, `created_at` for search quality evaluation.                                            |

RLS is enabled on both tables; policies allow the `authenticated` role to
select/insert/update/delete only rows where `user_id = (select auth.uid())`;
anonymous access is revoked. `supabase/tests/rls_isolation.sql` proves isolation
inside a rolled-back transaction (run after creating two test accounts).

### 2. Backend (web dashboard + API)

```bash
npm install
```

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
GEMINI_API_KEY=your-gemini-api-key

# Server-only keys/values (never prefix with NEXT_PUBLIC_):
SUPABASE_SECRET_KEY=your-supabase-secret-key   # only DELETE /api/account
NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com  # shown on /privacy (replace before launch)

# Optional: dedicated eval/test user for scripts and Playwright
EVAL_EMAIL=eval@example.com
EVAL_PASSWORD=your-eval-user-password
E2E_EMAIL=e2e@example.com
E2E_PASSWORD=your-e2e-user-password
```

The Gemini key is server-only; restart `npm run dev` after changing env. An
optional `GEMINI_EMBEDDING_MODEL` overrides `gemini-embedding-001`. Never put
`GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, or a `service_role` key in a
`NEXT_PUBLIC_*` variable or in the extension, and never commit `.env.local`.

```bash
npm run dev        # dashboard/API at http://localhost:3000 (alias: dev:web)
```

Open <http://localhost:3000> → `/login` → **Continue with Google** →
`/auth/callback` → `/dashboard`. `/privacy` is public.

### 3. Extension (side panel)

Copy `apps/extension/.env.example` to `apps/extension/.env.local`:

```dotenv
WXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
WXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
WXT_PUBLIC_API_BASE_URL=http://localhost:3000
```

Only the public publishable/anon key belongs here. `WXT_PUBLIC_API_BASE_URL`
defaults to `http://localhost:3000`; for a release build point it at your deployed
HTTPS URL. `apps/extension/wxt.config.ts` derives `host_permissions` from these two
URLs, so the built manifest requests only your Supabase project origin and API
origin — no manual manifest edit. Rebuild after changing either value.

```bash
npm run build:extension   # or: npm run build (builds web + extension)
```

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select `apps/extension/.output/chrome-mv3`.

For live development run `npm run dev:extension`. If sign-in fails with a redirect
error, copy the callback URL printed in the message into Supabase Redirect URLs
and try again.

### 4. Try the flow

1. Start the backend on `http://localhost:3000` with `GEMINI_API_KEY` set.
2. Open the side panel and sign in with Google.
3. Highlight error text on any page, right-click → **Save to FixRecall**; add a
   solution/tags and save.
4. Search by describing the problem in your own words (for example **"browser
   refuses my API call with login"**). Press **Copy** or **Open source**.
5. Open `/dashboard`, confirm the same fix appears, filter/edit/delete, toggle dark
   mode, export JSON from `/settings`, and open `/privacy`.
6. Reload the extension in `chrome://extensions` after rebuilds.

## API and search overview

All routes except `/api/health` require `Authorization: Bearer <supabase access
token>`, use the shared error envelope `{ "error": { "code", "message", "details?" } }`,
and enforce per-user rate limiting (60 requests/minute per server instance).

| Method   | Route               | Purpose                                                                            |
| -------- | ------------------- | ---------------------------------------------------------------------------------- |
| `GET`    | `/api/health`       | Public keep-alive probe (Supabase Auth + PostgREST)                                |
| `GET`    | `/api/me`           | Protected example route                                                            |
| `GET`    | `/api/fixes`        | List caller's fixes (RLS)                                                          |
| `POST`   | `/api/fixes`        | Validate draft, generate 768-dim embedding, store fix                              |
| `PATCH`  | `/api/fixes/[id]`   | Partial update; re-embed if text changed                                           |
| `DELETE` | `/api/fixes/[id]`   | Delete caller's fix                                                                |
| `POST`   | `/api/search`       | Hybrid/keyword/vector search; logs `search_events`, returns `results` + `searchId` |
| `POST`   | `/api/search/click` | Record clicked result for a search event                                           |
| `GET`    | `/api/export`       | Download all fixes as JSON                                                         |
| `DELETE` | `/api/account`      | Delete Supabase Auth account; fixes/search events cascade                          |

**Search:** keyword matching uses weighted full-text search plus case-insensitive
substring matching for exact error codes; vector search embeds the query with
Gemini (5-minute in-memory cache); hybrid combines both with Reciprocal Rank
Fusion. If Gemini fails in hybrid mode, the API falls back to keyword-only.
**Recorded evaluation (2026-12-25, 30 queries, limit 10):** keyword-only 18/30
(60.0%), vector-only 30/30 (100%), hybrid 30/30 (100%). See
[PHASE_3.md](PHASE_3.md), [PHASE_4.md](PHASE_4.md), and [PHASE_5.md](PHASE_5.md)
for API details and the evaluation method.

Run the evaluation with `node scripts/evaluate-search.mjs --seed` (add
`--cleanup` to remove seeded fixtures).

## Testing and quality

- **Unit tests (Vitest):** 174 web tests (29 files) + 60 extension tests (8 files)
  - 20 shared tests cover embedding chunking, Gemini retries, search ranking and
    snippets, validation, handlers/services, rate limiting, API routes, CORS,
    redirect safety, theme, API client, OAuth, form, highlight, storage, privacy
    support-email config, and shared schemas.
- **Playwright dashboard tests:** 6 specs cover login/theme persistence,
  signed-out redirect, public `/privacy`, empty state + skip link, filters,
  edit/delete with reload persistence, JSON export, and typed `DELETE` guard.
  `npm run test:e2e` runs against the dedicated test user (password grant + SSR
  cookie injection); public tests run without credentials, authenticated ones skip
  with a message when `E2E_EMAIL`/`E2E_PASSWORD` are absent.
- **Row Level Security proof:** `supabase/tests/rls_isolation.sql` in Supabase SQL
  Editor.
- **CI (`.github/workflows/ci.yml`):** on pushes/PRs to `main`, `backend`,
  `frontend`: format check, lint, typecheck, unit tests, build (web + extension on
  main), Playwright install + E2E when `playwright.config.ts` exists, report
  artifact on failure.
- **Keep-alive (`.github/workflows/keep-alive.yml`):** Mondays 06:00 UTC + manual
  dispatch; calls `$FIXRECALL_API_URL/api/health` when the variable is set, falls
  back to direct Supabase probes, or exits cleanly with a notice.

GitHub Actions configuration:

**Secrets** (Settings → Secrets and variables → Actions → Secrets):
`E2E_EMAIL`, `E2E_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`.

**Variables:** `FIXRECALL_API_URL` = deployed backend origin (no trailing slash).

## Launch and Chrome Web Store (Phase 7)

The repository-side launch kit is complete; the external store steps are manual.

### Privacy policy

`/privacy` (`apps/web/app/privacy/page.tsx`) is a public prerendered page linked
from login, dashboard, and settings footers. It explains account email/ID, saved
fixes + embeddings, search events, local browser storage, what is sent to Google
Gemini (including free-tier data-use caveat), subprocessors, export, and account
deletion. Source text is in [PRIVACY.md](PRIVACY.md). Set
`NEXT_PUBLIC_SUPPORT_EMAIL` to a real monitored inbox before submitting.

### Deployment

Follow [docs/deployment.md](docs/deployment.md) for production Supabase/Vercel
setup, redirect URLs, environment variables, GitHub Actions config, release
extension build, store submission, and smoke tests. A free Vercel URL works; no
purchased domain is required.

### Shareable review / store zip

```bash
npm run build:extension
npm run zip
```

This writes `apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` (WXT's
fixed name for this package/version; bump `apps/extension/package.json` for a new
release) with `manifest.json` at the zip root. It can be uploaded directly to the
Chrome Web Store or unzipped and loaded via `chrome://extensions` → **Developer
mode** → **Load unpacked**. The zip is ignored by git (`.output/` is ignored). A
copy with a friendlier filename is kept at
`release/fixrecall-extension-0.1.0-review.zip` (ignored by git; same contents).

**Important:** a build made with `WXT_PUBLIC_API_BASE_URL=http://localhost:3000`
only works while the backend runs locally. For friends without the backend, deploy
it first, set the deployed HTTPS URL, rebuild, and share that zip. Do not include
`.env.local` or any secrets in the zip.

### Store assets and docs (`docs/store/`)

- [listing.md](docs/store/listing.md) — name, short/detailed descriptions,
  category, single-purpose statement, asset order, release notes.
- [permissions.md](docs/store/permissions.md) — plain-language justification for
  every permission and host permission, permissions not requested, no remote code.
- [privacy-practices.md](docs/store/privacy-practices.md) — Chrome Web Store
  privacy tab checklist, data-use matrix, retention/deletion, `/privacy` URL.
- [testing-and-feedback.md](docs/store/testing-and-feedback.md) — message to
  testers, install steps, 10-minute review checklist, known limitations.
- [feedback.md](docs/store/feedback.md) — rating questions, short-answer prompts,
  bug template, triage guide.
- [demo-video-script.md](docs/store/demo-video-script.md) — 60-second storyboard,
  captions, optional voiceover, shot checklist.
- [.github/ISSUE_TEMPLATE/feedback.yml](.github/ISSUE_TEMPLATE/feedback.yml) —
  GitHub feedback issue form.

### External launch steps still required

1. Deploy the backend using [docs/deployment.md](docs/deployment.md); set
   production Supabase Auth redirect URLs and a real `NEXT_PUBLIC_SUPPORT_EMAIL`.
2. Build the extension with `WXT_PUBLIC_API_BASE_URL` set to the deployed HTTPS URL
   and inspect the built manifest permissions/hosts.
3. Create/verify the Chrome Web Store developer account, pay the one-time $5 fee,
   upload the zip, and fill the listing with the docs/assets above.
4. Record/upload the 60-second demo video, add it to the listing, and submit for
   review.
5. Share the review zip with 10–20 developers using the tester guide and collect
   feedback.
6. After approval, install from the store in a clean profile and smoke-test
   login → save → search → dashboard.

## Scripts

| Command                                          | What it does                                             |
| ------------------------------------------------ | -------------------------------------------------------- |
| `npm run dev` / `npm run dev:web`                | Start the dashboard/API at `localhost:3000`              |
| `npm run dev:extension`                          | Start the extension in WXT development mode              |
| `npm run build`                                  | Build both the dashboard and the extension               |
| `npm run build:web`                              | Production build of the dashboard                        |
| `npm run build:extension`                        | Production build of the extension                        |
| `npm run start`                                  | Serve the production dashboard                           |
| `npm run zip`                                    | Create the store/review zip in `apps/extension/.output/` |
| `npm run screenshots:store`                      | Recapture store screenshots + promo tile                 |
| `npm run typecheck`                              | Run strict TypeScript checks across workspaces           |
| `npm run lint`                                   | Run ESLint                                               |
| `npm run format` / `npm run format:check`        | Format / check files with Prettier                       |
| `npm run test`                                   | Run all Vitest suites (web + extension + shared)         |
| `npm run test:e2e`                               | Run Playwright dashboard tests (auto-starts dev server)  |
| `node scripts/capture-dashboard-screenshots.mjs` | Refresh `docs/screenshots/` from the production server   |
| `node scripts/evaluate-search.mjs --seed`        | Seed fixtures and evaluate keyword/vector/hybrid search  |

## Phase write-ups

- [Phase 1 — Extension skeleton](docs/phases/phase-1-extension-skeleton.md)
- [Phase 2 — Database and login](docs/phases/phase-2-database-and-login.md)
- [Phase 3 — Save and list API](docs/phases/phase-3-save-and-list-api.md)
- [Phase 4 — Meaning-based search](docs/phases/phase-4-search.md)
- [Phase 5 — Dashboard and evaluation](docs/phases/phase-5-dashboard-and-evaluation.md)
- [Phase 6 — Quality and polish](docs/phases/phase-6-quality-and-polish.md)
- [Phase 7 — Launch](docs/phases/phase-7-launch.md)

Full layman + technical write-ups for phases 6 and 7 are also in
[PHASE_6.md](PHASE_6.md) and [PHASE_7.md](PHASE_7.md).
