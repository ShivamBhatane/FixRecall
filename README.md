# FixRecall

A Chrome extension that remembers the fixes you find and helps you find them again by meaning.

> **Current status: Phase 6 complete (quality and polish — tests, CI, dark mode).**  
> The extension side panel signs in with Google, saves fixes with the backend's
> `/api/fixes` API, loads them on any device, and searches by meaning via
> `POST /api/search` with click tracking. Phase 6 adds a persisted dark mode,
> accessible controls, clearer empty states, a shared CI workflow, and a weekly
> keep-alive workflow. The database migrations, dashboard, API routes, API/RLS
> tests, and Playwright dashboard tests live on the `backend` branch.

## What works right now

- Google sign-in inside the side panel using `chrome.identity.launchWebAuthFlow` and
  Supabase Auth PKCE.
- Session persisted in `chrome.storage.local`, so you stay signed in across side panel
  reopens and browser restarts.
- Your signed-in email is shown in the side panel, with a **Sign out** button.
- Fixes are saved to your account through the backend API:
  - highlight text, right-click → **Save to FixRecall**
  - side panel prefilled with the selection, page title, and URL
  - save fixes with solution, note, and tags
  - the backend generates an embedding and stores the fix in Supabase
  - fixes load after sign-in and appear in any browser profile using the same account
- Meaning-based search from the top of the side panel:
  - results appear after a 350 ms pause in typing
  - finds fixes by meaning (Gemini embeddings) and by exact words/error codes
  - result cards highlight matching words and show tags and source metadata
  - **Copy** copies the full solution text; **Open source** opens the original page
  - keyboard navigation: **Arrow Up/Down**, **Enter**, and **Escape**
  - loading, no-results, and error-with-**Retry** states; clearing search returns to the
    saved-fixes list
  - **Copy** and **Open source** log result clicks to `POST /api/search/click`
    (fire-and-forget)
- Clear loading, saving, empty, and error states, including a **Retry** button if loading
  fixes fails and a two-step empty state that explains how to save the first fix.
- Light/dark theme toggle in the header, saved in local storage and following the OS
  color scheme on first launch — no light flash when the panel opens.
- Keyboard accessibility basics: skip link, visible focus rings, labeled fields with
  linked validation errors, `role="status"` / `role="alert"` feedback, and reduced-motion
  support.
- Old Phase 1/2 local-only fixes are intentionally left untouched in Chrome storage and are
  not shown or uploaded.
- Friendly validation, cancellation, expired-session, and configuration error messages.

## Project structure (frontend branch)

```text
.
├── apps/
│   └── extension/
│       ├── entrypoints/
│       │   ├── background.ts          # context menu + side panel opening
│       │   └── sidepanel/
│       │       ├── App.tsx            # auth gate + saved fixes + search
│       │       ├── main.tsx           # applies the saved theme before first paint
│       │       ├── style.css          # Tailwind + dark variant + reduced motion
│       │       └── components/
│       │           ├── LoginScreen.tsx
│       │           ├── SaveForm.tsx
│       │           ├── FixList.tsx
│       │           ├── SearchPanel.tsx
│       │           └── ThemeToggle.tsx
│       ├── components/Icons.tsx
│       ├── lib/
│       │   ├── api.ts                 # authenticated /api fixes + search client
│       │   ├── auth.ts                # Chrome Identity + Supabase OAuth flow
│       │   ├── oauth.ts               # callback parsing + friendly errors
│       │   ├── supabase.ts            # Supabase client with chrome.storage adapter
│       │   ├── theme.ts               # theme resolution + persistence
│       │   ├── domain.ts
│       │   ├── form.ts
│       │   ├── highlight.ts
│       │   ├── search.ts
│       │   └── storage.ts             # pending right-click captures only
│       ├── public/icon/
│       ├── .env.example
│       └── wxt.config.ts
├── packages/
│   └── shared/                        # shared Zod schemas + API envelopes
├── .github/workflows/
│   ├── ci.yml                         # format, lint, type-check, tests, build
│   └── keep-alive.yml                 # weekly scheduled Supabase ping
├── docs/
│   ├── phases/                        # Phase 1-6 write-ups
│   └── screenshots/                   # extension login, save, saved fixes, dark mode
├── PHASE_6.md
├── eslint.config.js
├── tsconfig.base.json
└── package.json
```

The extension uses **WXT** (Manifest V3), **React**, **TypeScript**, **Tailwind CSS 4**,
**Zod**, and **Supabase JS**. Tests use **Vitest**.

## Architecture

```mermaid
flowchart LR
  subgraph Chrome["Chrome browser"]
    Page["Any web page<br/>highlight text + right-click"]
    Worker["Extension service worker<br/>context menu + page title"]
    Panel["Side panel (WXT + React)<br/>frontend branch"]
    Local["chrome.storage.local<br/>session + pending capture<br/>localStorage: theme"]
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
  CI["GitHub Actions CI<br/>lint, typecheck, test, build"] --> Dashboard
  CI --> Panel
  KeepAlive["Weekly keep-alive workflow"] --> API
  Admin["Auth Admin API<br/>delete account only"] -.->|"server-only SUPABASE_SECRET_KEY"| Auth
  API -.-> Admin
```

The extension and dashboard share the same Supabase account. The API routes
verify the Supabase bearer token on every request and create a token-scoped
Supabase client, so Row Level Security applies to every read and write. Only
`DELETE /api/account` uses a server-only admin key.

## Screenshots (extension side panel)

| Sign in                                                                     | Save a fix                                                             |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![FixRecall extension sign-in screen](docs/screenshots/extension-login.png) | ![FixRecall side panel save form](docs/screenshots/extension-save.png) |

| Saved fixes                                                                    | Dark mode                                                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| ![FixRecall side panel saved fixes list](docs/screenshots/extension-fixes.png) | ![FixRecall side panel in dark mode](docs/screenshots/extension-dark.png) |

Screenshots are captured from the production build of the extension loaded in
Edge/Chrome with the dedicated test account, with the email and avatar masked
before saving. Dashboard screenshots (login, dashboard light/dark, settings) are
on the `backend` branch under `docs/screenshots/`.

## Setup

Requirements: Node.js 22+, Chrome, and the `backend` branch running locally on
`http://localhost:3000` with a `GEMINI_API_KEY` in `apps/web/.env.local`.

```bash
npm install
```

### 1. Configure Supabase (shared backend project)

Use the Supabase project set up on the `backend` branch:

1. Run the Phase 2–4 migrations there (`supabase/migrations/`).
2. Enable the **Google** auth provider in Supabase.
3. Add the extension callback URL to
   **Authentication → URL Configuration → Redirect URLs**:
   `https://<extension-id>.chromiumapp.org/auth/callback`

You can find the extension ID after loading the unpacked extension in `chrome://extensions`.

### 2. Add extension environment variables

Copy `apps/extension/.env.example` to `apps/extension/.env.local` and fill in:

```dotenv
WXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
WXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
WXT_PUBLIC_API_BASE_URL=http://localhost:3000
```

`WXT_PUBLIC_API_BASE_URL` defaults to `http://localhost:3000` when omitted. When you deploy
the backend later, point this at the HTTPS URL and add that origin to `host_permissions` in
`apps/extension/wxt.config.ts`.

Only the **public** publishable/anon key belongs here. Never put a service-role/secret key
or `GEMINI_API_KEY` in the extension or commit `.env.local`.

### 3. Run the backend

On the `backend` branch, follow its README to configure Supabase and add `GEMINI_API_KEY`
to `apps/web/.env.local`, then start the API:

```bash
npm run dev
```

It must be reachable at `http://localhost:3000` before saving or loading fixes.

### 4. Build and load

```bash
npm run build
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select `apps/extension/.output/chrome-mv3`.

For live development, run `npm run dev`.

## Try Phase 3

1. Start the backend on `http://localhost:3000` with `GEMINI_API_KEY` set.
2. Open the side panel and click **Continue with Google**.
3. Confirm your email appears and the fixes list finishes loading (or shows the empty state).
4. Save a fix. It should appear at the top with **Saved to your account**.
5. In **Supabase → Table Editor → fixes**, confirm the row exists for your user and
   `embedding` is non-null with 768 values:
   `select user_id, title, vector_dims(embedding) from fixes order by created_at desc limit 5;`
6. Open another Chrome profile, load the extension, and sign in with the same account — the
   fix should appear. Signing in with a different account should not show it.
7. Stop the backend and reopen the side panel to see the load-error state and **Retry**
   button; start the backend again and click **Retry**.
8. Click **Sign out** and confirm the login screen returns and the fix list is cleared.

If sign-in fails with a redirect error, copy the extension callback URL printed in the error
message and add it to Supabase Redirect URLs, then try again.

## Try Phase 4 (search)

1. On the `backend` branch, run `supabase/migrations/20261225000000_search_functions.sql`
   in the Supabase SQL Editor and keep `npm run dev` running with `GEMINI_API_KEY` set.
2. Rebuild and reload the extension (`npm run build`, then reload it in `chrome://extensions`).
3. Save (or reuse) a fix that talks about browsers blocking an API call or the origin
   allowlist.
4. Search **"browser refuses my API call with login"**. The fix should appear even if
   those words are not its exact title.
5. Search an exact error code you saved (for example `ERR_CONNECTION_REFUSED`) and confirm
   it appears.
6. Check the highlighted words, **Copy** (button briefly shows **Copied**), **Open source**,
   **Arrow Up/Down**, **Enter**, and **Escape**. Clearing the box should bring back the
   normal saved-fixes list.

See [PHASE_4.md](PHASE_4.md) for the full explanation and verification checklist.

## Quality and polish (Phase 6)

### Automated test coverage

- **Extension unit tests (Vitest):** 60 tests in 8 files cover API client requests and
  error mapping (`lib/api.test.ts`), OAuth callback parsing (`lib/oauth.test.ts`),
  form validation (`lib/form.test.ts`), domain/date helpers (`lib/domain.test.ts`),
  search helpers (`lib/search.test.ts`), text highlighting (`lib/highlight.test.ts`),
  pending-capture storage (`lib/storage.test.ts`), and theme resolution/persistence
  (`lib/theme.test.ts`). Run with `npm run test` (also runs the 20 shared schema tests).
- **Backend-branch tests:** API route tests, the protected-route security matrix,
  handler/service/ranking/snippet/validation suites, the RLS isolation proof
  (`supabase/tests/rls_isolation.sql`), and Playwright dashboard specs live on the
  `backend` branch and run through the same CI workflow there.

### GitHub Actions CI

`.github/workflows/ci.yml` runs on every push and pull request to `main`,
`backend`, and `frontend`:

1. `npm ci`
2. `npm run format:check`, `npm run lint`, `npm run typecheck`
3. `npm run test` (extension or web + shared Vitest suites)
4. `npm run build` (extension bundle with WXT, or Next.js dashboard)
5. Playwright install + `npm run test:e2e` only when `playwright.config.ts` exists —
   skipped on this branch, where the build is the extension bundle

The workflow file is identical on both branches so merge conflicts stay minimal.

### Weekly keep-alive workflow

`.github/workflows/keep-alive.yml` runs every Monday at `06:00 UTC` (plus manual
`workflow_dispatch`) to keep a free Supabase project from pausing:

1. If the repository variable `FIXRECALL_API_URL` is set, it calls
   `GET <FIXRECALL_API_URL>/api/health` with retries.
2. Otherwise it falls back to pinging
   `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/health` and `/rest/v1/fixes` directly with
   the repository secrets `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. If neither is configured, it logs a GitHub Actions notice and exits cleanly.

### Dark mode, UI cleanup, and accessibility

- **Dark mode:** `apps/extension/lib/theme.ts` resolves a saved `fixrecall-theme`
  value from `localStorage` in the side panel (falling back to
  `prefers-color-scheme: dark`), and `initTheme()` runs in `main.tsx` before React's
  first paint so the panel never flashes light. `ThemeToggle.tsx` in the header
  switches themes and persists the choice. The palette uses slate/indigo/violet
  surfaces, not a flat grayscale inversion.
- **UI cleanup:** consistent rounded cards, slate borders, indigo primary actions,
  compact labeled filters, and clearer status messages across login, search, save
  form, saved-fixes list, and the error/loading states. The footer no longer says
  "Phase 5".
- **Empty-state wording:** "No fixes saved yet" now explains the two ways to save
  a first fix (form or highlight + right-click); "No matching fixes" suggests
  rephrasing or pasting the exact error code.
- **Accessibility basics:** skip-to-content link targeting `<main id="main-content">`,
  semantic landmarks (`header`, `main`, `section`, `article`), labeled fields with
  `aria-invalid` + `aria-describedby` error links, `role="status"` / `role="alert"`
  live feedback, `aria-busy` on async buttons, `aria-current` on the active result,
  accessible names on icon buttons, visible focus rings, disabled opacity/cursor,
  and a `prefers-reduced-motion` rule that disables animations.

See [PHASE_6.md](PHASE_6.md) for the full layman and technical write-up and
verification checklist.

## Scripts

| Command                                        | What it does                            |
| ---------------------------------------------- | --------------------------------------- |
| `npm run dev`                                  | Start the extension in development mode |
| `npm run build`                                | Build the production extension          |
| `npm run typecheck`                            | Run strict TypeScript checks            |
| `npm run lint`                                 | Run ESLint                              |
| `npm run format`                               | Format files with Prettier              |
| `npm run format:check`                         | Check formatting                        |
| `npm run test`                                 | Run Vitest unit tests                   |
| `npm run zip --workspace @fixrecall/extension` | Create a zip for the Chrome Web Store   |

## Shared data shapes

`packages/shared` defines the Zod schemas both the extension and backend import:

- `fixDraftSchema` — fields a user enters for a fix
- `fixPatchSchema` — partial update payload for `PATCH /api/fixes/[id]`
- `fixSchema` — a saved fix with `id`, `createdAt`, `updatedAt`
- `fixResponseSchema`, `fixListResponseSchema`, `apiErrorResponseSchema` — API envelopes
- `searchRequestSchema`, `searchResponseSchema`, `searchResultSchema` — Phase 4 search request/response shapes
- `searchClickRequestSchema` — Phase 5 click-tracking request body
- `extractSearchTerms` — shared stop-word-aware term extraction for highlighting and snippets

## Phase write-ups

- [Phase 1 — Extension skeleton](docs/phases/phase-1-extension-skeleton.md)
- [Phase 2 — Database and login](docs/phases/phase-2-database-and-login.md)
- [Phase 3 — Save and list API](docs/phases/phase-3-save-and-list-api.md)
- [Phase 4 — Meaning-based search](docs/phases/phase-4-search.md)
- [Phase 6 — Quality and polish](docs/phases/phase-6-quality-and-polish.md)

Phase 5 dashboard, click tracking, and evaluation write-ups live on the `backend`
branch.

## Next phase

Phase 7 is launch: write the privacy policy (what is stored, what is sent to
Gemini, how to delete data), prepare Chrome Web Store permission justifications
and store screenshots, pay the one-time fee, submit the extension, and share a
loadable build with 10–20 developers while collecting feedback.
