# FixRecall

[![CI](https://github.com/ShivamBhatane/FixRecall/actions/workflows/ci.yml/badge.svg)](https://github.com/ShivamBhatane/FixRecall/actions/workflows/ci.yml)

A Chrome extension and web dashboard that save the fixes you find while debugging and bring them back by meaning.

FixRecall lives in the browser side panel. Highlight an error on any page, right-click, save the solution, and later search for it in your own words — even when you do not remember the exact error text.

## Features

### Chrome extension

- Google sign-in through Supabase Auth (`chrome.identity.launchWebAuthFlow` + PKCE).
- Persistent session stored in `chrome.storage.local`.
- Right-click capture with prefilled page text, title, and URL.
- Save fixes with solution, note, tags, and source metadata.
- Meaning-based search with hybrid keyword + vector ranking, highlighted snippets, keyboard navigation, copy, and open-source actions.
- Click tracking for search quality evaluation.
- Light and dark mode with persisted preference.
- Accessible labels, live regions, skip link, focus states, and reduced-motion support.

### Web dashboard and API

- Next.js App Router dashboard at `/dashboard` with tag/domain filtering, inline editing, and delete confirmation.
- Settings page with JSON export and permanent account deletion.
- Public, static privacy policy at `/privacy`.
- Protected REST API with per-user rate limiting, structured errors, CORS for extension origins, and public health endpoint.
- Supabase Postgres with Row Level Security on every user table.
- Gemini embeddings (`gemini-embedding-001`, 768 dimensions) and hybrid search using Reciprocal Rank Fusion.

## Screenshots

| Dashboard                                                            | Dashboard (dark)                                                         |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| ![FixRecall dashboard in light mode](docs/screenshots/dashboard.png) | ![FixRecall dashboard in dark mode](docs/screenshots/dashboard-dark.png) |

| Login                                               | Settings                                                                                 |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ![FixRecall login page](docs/screenshots/login.png) | ![FixRecall settings page with export and delete account](docs/screenshots/settings.png) |

| Sign in                                                                     | Save a fix                                                             |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![FixRecall extension sign-in screen](docs/screenshots/extension-login.png) | ![FixRecall side panel save form](docs/screenshots/extension-save.png) |

| Saved fixes                                                                    | Dark mode                                                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| ![FixRecall side panel saved fixes list](docs/screenshots/extension-fixes.png) | ![FixRecall side panel in dark mode](docs/screenshots/extension-dark.png) |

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

  subgraph Dashboard["Dashboard + API (Next.js 16)"]
    UI["/login, /dashboard, /settings, /privacy"]
    API["/api/fixes, /api/search, /api/search/click,<br/>/api/export, /api/account, /api/health"]
    UI -->|"same-origin fetch + cookie session"| API
    Panel -->|"Bearer access token"| API
  end

  subgraph Supabase["Supabase project"]
    Auth["Auth<br/>Google OAuth + test-user password grant"]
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

The extension and dashboard use the same Supabase account. Every API route except `/api/health` verifies the Supabase bearer token and creates a token-scoped Supabase client, so Row Level Security applies to all user data. Only `DELETE /api/account` uses a server-only admin key. Cross-origin requests from `chrome-extension://` origins are allowed by `apps/web/lib/api/cors.ts`.

## Tech stack

- **Extension:** WXT (Manifest V3), React 19, TypeScript, Tailwind CSS 4, Zod, Supabase JS.
- **Web app / API:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase SSR, Google Gemini, Zod.
- **Database:** Supabase Postgres, pgvector, Row Level Security.
- **Testing:** Vitest, Playwright.
- **Tooling:** npm workspaces, ESLint, Prettier, GitHub Actions.

## Project structure

```text
.
├── apps/
│   ├── extension/                  # Chrome side panel (WXT + React)
│   │   ├── components/
│   │   ├── entrypoints/            # background service worker + sidepanel UI
│   │   ├── lib/                    # API client, auth, search, storage, theme
│   │   ├── public/icon/            # 16, 32, 48, 128 px icons
│   │   ├── .env.example
│   │   └── wxt.config.ts           # manifest + host permission derivation
│   └── web/                        # Next.js dashboard and API
│       ├── app/
│       │   ├── api/                # route handlers (fixes, search, export, account, health)
│       │   ├── auth/callback/      # OAuth code exchange
│       │   ├── dashboard/          # fix manager
│       │   ├── login/              # Google sign-in
│       │   ├── privacy/            # public privacy policy
│       │   └── settings/           # export + delete account
│       ├── components/             # dashboard UI components
│       ├── e2e/                    # Playwright specs + auth helper
│       ├── lib/                    # embeddings, search, fixes, auth, Supabase clients
│       ├── proxy.ts                # refreshes Supabase session cookies
│       ├── .env.example
│       └── package.json
├── packages/
│   └── shared/                     # shared Zod schemas + API envelopes
├── supabase/
│   ├── migrations/                 # tables, RLS, search functions
│   └── tests/rls_isolation.sql     # proves account isolation
├── scripts/
│   ├── evaluate-search.mjs         # keyword/vector/hybrid search evaluation
│   ├── search-eval-fixtures.json   # 30 fixtures + 30 queries
│   └── capture-dashboard-screenshots.mjs
├── docs/
│   ├── deployment.md               # production deployment guide
│   └── screenshots/                # dashboard + extension screenshots
├── .github/
│   ├── workflows/{ci,keep-alive}.yml
│   └── ISSUE_TEMPLATE/feedback.yml
├── PRIVACY.md                      # source text for /privacy
├── README.md
├── eslint.config.js
├── playwright.config.ts
├── tsconfig.base.json
└── package.json
```

## Getting started

### Prerequisites

- Node.js 22+
- Chrome or Edge
- A Supabase project
- A Google Cloud OAuth web client
- A Gemini API key from Google AI Studio

### 1. Database and authentication

Run the migrations in `supabase/migrations/` in filename order from the Supabase SQL Editor (or with the Supabase CLI):

```text
supabase/migrations/20261221000000_create_core_tables.sql
supabase/migrations/20261221000100_enable_rls.sql
supabase/migrations/20261225000000_search_functions.sql
```

Configure Google sign-in:

1. In **Google Cloud Console → APIs & Services → OAuth consent screen**, configure an External consent screen. Add test accounts while in Testing, and publish the app before public launch.
2. Create an OAuth client ID of type **Web application** with redirect URI:

   ```text
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

3. In **Supabase Dashboard → Authentication → Providers → Google**, enable Google and paste the client ID and secret.
4. In **Supabase Dashboard → Authentication → URL Configuration**, set the Site URL and redirect URLs:

   - Local dashboard: `http://localhost:3000/auth/callback`
   - Deployed dashboard: `https://<your-domain>/auth/callback`
   - Extension: `https://<extension-id>.chromiumapp.org/auth/callback` for each extension ID you use

### 2. Web app and API

```bash
npm install
```

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
GEMINI_API_KEY=your-gemini-api-key

# Server-only values (never prefix with NEXT_PUBLIC_):
SUPABASE_SECRET_KEY=your-supabase-secret-key
NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com

# Used by evaluation scripts and Playwright tests:
EVAL_EMAIL=eval@example.com
EVAL_PASSWORD=your-eval-user-password
E2E_EMAIL=e2e@example.com
E2E_PASSWORD=your-e2e-user-password
```

`GEMINI_API_KEY` and `SUPABASE_SECRET_KEY` are server-only. Restart the dev server after changing environment variables and never commit `.env.local`.

Start the dashboard and API:

```bash
npm run dev
```

Open <http://localhost:3000> → `/login` → **Continue with Google** → `/dashboard`. The privacy policy is public at `/privacy`.

### 3. Extension

Copy `apps/extension/.env.example` to `apps/extension/.env.local`:

```dotenv
WXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
WXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
WXT_PUBLIC_API_BASE_URL=http://localhost:3000
```

Only public values belong in the extension. `apps/extension/wxt.config.ts` derives `host_permissions` from `WXT_PUBLIC_SUPABASE_URL` and `WXT_PUBLIC_API_BASE_URL`.

Build and load the extension:

```bash
npm run build:extension
```

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `apps/extension/.output/chrome-mv3`.

For live development, run `npm run dev:extension`. If sign-in reports a redirect error, add the callback URL shown in the message to Supabase Redirect URLs.

### 4. Try the flow

1. Start the web app on `http://localhost:3000` with `GEMINI_API_KEY` set.
2. Open the side panel and sign in with Google.
3. Highlight error text on any page, right-click, and choose **Save to FixRecall**.
4. Add a solution and tags, then save.
5. Search for the fix in your own words and use **Copy** or **Open source**.
6. Open `/dashboard` to filter, edit, and delete fixes; export JSON from `/settings`; toggle dark mode and open `/privacy`.

Legacy local-only fixes saved by older versions of the extension are intentionally hidden and left untouched in `chrome.storage.local`.

## API overview

All routes except `/api/health` require `Authorization: Bearer <supabase access token>`. Errors use the envelope `{ "error": { "code", "message", "details?" } }`. Requests are rate limited per user (60 requests/minute per server instance).

| Method   | Route               | Purpose                                                                                    |
| -------- | ------------------- | ------------------------------------------------------------------------------------------ |
| `GET`    | `/api/health`       | Public keep-alive probe for Supabase Auth and PostgREST                                    |
| `GET`    | `/api/me`           | Protected example route                                                                    |
| `GET`    | `/api/fixes`        | List the caller's fixes (RLS)                                                              |
| `POST`   | `/api/fixes`        | Validate a fix, generate a 768-dim embedding, and store it                                 |
| `PATCH`  | `/api/fixes/[id]`   | Partially update a fix; re-embed when text changes                                         |
| `DELETE` | `/api/fixes/[id]`   | Delete one of the caller's fixes                                                           |
| `POST`   | `/api/search`       | Hybrid, keyword, or vector search; logs `search_events` and returns `results` + `searchId` |
| `POST`   | `/api/search/click` | Record the clicked result for a search event                                               |
| `GET`    | `/api/export`       | Download all fixes as JSON                                                                 |
| `DELETE` | `/api/account`      | Delete the Supabase Auth account; fixes and search events cascade                          |

### Search

- **Keyword search** combines weighted full-text ranking with case-insensitive substring matching for exact error codes.
- **Vector search** embeds the query with Gemini, with a 5-minute in-memory cache.
- **Hybrid search** fuses keyword and vector rankings with Reciprocal Rank Fusion and falls back to keyword-only if Gemini fails.

Recorded evaluation on 30 fixture queries (limit 10): keyword-only **18/30 (60%)**, vector-only **30/30 (100%)**, hybrid **30/30 (100%)**.

Run it locally:

```bash
node scripts/evaluate-search.mjs --seed
node scripts/evaluate-search.mjs --cleanup
```

## Testing and quality

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

- **Vitest:** 174 web tests, 60 extension tests, and 20 shared tests cover embeddings, Gemini retries, search ranking and snippets, validation, handlers/services, rate limiting, API routes, CORS, redirect safety, theme, API client, OAuth, forms, highlight capture, storage, privacy config, and shared schemas.
- **Playwright:** 6 dashboard specs cover login and theme persistence, signed-out redirect, public `/privacy`, empty state and skip link, filtering, inline edit with reload persistence, delete confirmation, JSON export, and the typed `DELETE` account-deletion guard.
- **RLS proof:** `supabase/tests/rls_isolation.sql` verifies one account cannot read or modify another account's rows.
- **CI:** GitHub Actions runs formatting, lint, typecheck, unit tests, production builds, and Playwright on pushes and pull requests to `main`. Authenticated E2E tests read `E2E_EMAIL`, `E2E_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `GEMINI_API_KEY` from repository secrets.
- **Keep-alive:** a weekly workflow calls `$FIXRECALL_API_URL/api/health`, or falls back to direct Supabase health probes, so the free Supabase project does not pause.

## Deployment

See [docs/deployment.md](docs/deployment.md) for production Supabase setup, Vercel deployment of `apps/web`, environment variables, GitHub Actions configuration, release extension build, and smoke tests.

- The Next.js dashboard/API deploys to **Vercel** as a single project with Root Directory `apps/web`.
- The extension is built and packaged locally with `npm run zip`; the zip in `apps/extension/.output/` contains `manifest.json` at its root and can be uploaded to the Chrome Web Store or loaded unpacked.
- A release build must use `WXT_PUBLIC_API_BASE_URL=https://<your-domain>` and the production Supabase project.

## Privacy

The public policy at `/privacy` explains what is stored, what is sent to Gemini, and how to export or delete data. The source text lives in [PRIVACY.md](PRIVACY.md). Configure `NEXT_PUBLIC_SUPPORT_EMAIL` with a monitored inbox before going live.

## Scripts

| Command                                          | Purpose                                                 |
| ------------------------------------------------ | ------------------------------------------------------- |
| `npm run dev` / `npm run dev:web`                | Start the dashboard/API at `http://localhost:3000`      |
| `npm run dev:extension`                          | Start WXT development mode for the extension            |
| `npm run build`                                  | Build both the dashboard and extension                  |
| `npm run build:web`                              | Production build of the dashboard/API                   |
| `npm run build:extension`                        | Production build of the extension                       |
| `npm run start`                                  | Serve the production dashboard                          |
| `npm run zip`                                    | Package the extension into a store-ready zip            |
| `npm run typecheck`                              | Type-check all workspaces                               |
| `npm run lint`                                   | Run ESLint                                              |
| `npm run format` / `npm run format:check`        | Format / verify formatting with Prettier                |
| `npm run test`                                   | Run all Vitest suites                                   |
| `npm run test:e2e`                               | Run Playwright dashboard tests                          |
| `node scripts/evaluate-search.mjs --seed`        | Seed fixtures and evaluate search modes                 |
| `node scripts/capture-dashboard-screenshots.mjs` | Refresh dashboard screenshots from the production build |
