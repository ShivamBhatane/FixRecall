# FixRecall Phase 6 — Quality, Tests, CI & Polish

**What changed:** FixRecall now has an automated safety net. Unit tests cover the
tricky search and embedding logic, API tests prove every protected route rejects
bad credentials, Playwright drives the real dashboard through its core flows, and
GitHub Actions runs the whole check suite on every push and pull request. A
weekly scheduled workflow pings the API so a free Supabase project does not
pause. The dashboard and extension also received a real dark mode, clearer
empty states, and accessibility basics.

---

## 1. Layman's terms

### Before Phase 6

- The features worked, but there was no single command that checked formatting,
  types, lint, tests, and the production build together.
- Nobody outside a developer's machine had clicked through the dashboard
  automatically.
- Free Supabase projects pause after seven days without activity, which could
  break a demo or a shared build.
- The dashboard was light-only. Several controls relied on color or visual
  position, and empty states could explain more clearly what to do next.

### After Phase 6

#### A repeatable test suite

- **Unit tests** exercise the small, easy-to-break pieces: chunking long fix text
  before embedding, combining keyword and vector ranks, search snippets,
  validation limits, retries, and theme resolution.
- **API route tests** check every endpoint and confirm that missing or malformed
  bearer tokens get a consistent `401` response.
- **Row Level Security proof** (`supabase/tests/rls_isolation.sql`) still proves
  that account A cannot read or change account B's data.
- **Playwright browser tests** open the dashboard in a real browser and check:
  login rendering, light/dark persistence, signed-out redirects, the empty state,
  keyboard skip link, filters, editing, deleting, JSON export, and the typed
  `DELETE` confirmation guard.

#### One CI pipeline

Every push or pull request to `main`, `backend`, or `frontend` runs the same
sequence:

1. Install dependencies.
2. Check formatting and lint.
3. Type-check.
4. Run unit tests.
5. Build the app.
6. Run browser tests when a Playwright config exists.

A red check now means a regression was caught before merge.

#### A weekly wake-up call for Supabase

A free scheduled GitHub Actions workflow calls the backend's public
`GET /api/health` endpoint every Monday. That endpoint pings Supabase Auth and
PostgREST, which counts as project activity. If the API is not deployed yet,
the workflow can ping the Supabase endpoints directly. If nothing is configured,
it prints a notice and exits cleanly.

#### Dark mode and polish

- A sun/moon button switches between light and dark themes. The choice is saved
  in the browser and restored before the page paints, so there is no bright
  flash on reload.
- Dark mode uses a deep slate background with indigo/violet accents and
  translucent cards, not a flat grayscale inversion.
- Empty lists explain the next step instead of only saying "nothing here".
- Buttons, fields, links, live messages, and dialogs have visible focus states,
  labels, and screen-reader text. Motion is reduced when the OS asks for it.

### Simple analogy

Phase 5 built the filing cabinet and gave it drawers. Phase 6 adds the
**inspection checklist**, the **automatic fire drill**, the **night watchman**
who wakes the database once a week, and a **comfortable pair of glasses** so the
whole thing is pleasant to read in any lighting.

---

## 2. Technical explanation

### Components touched

| Layer     | Component                                                                                       | Responsibility                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Tests     | `apps/web/lib/**/*.test.ts`, `packages/shared/src/schemas.test.ts`                              | Chunking, embedding retries, ranking, snippets, validation, filters, handlers, rate limiting   |
| API tests | `apps/web/app/api/**/*.test.ts`, `apps/web/app/api/route-security.test.ts`                      | Endpoint behavior, CORS preflight, auth envelope, health probe                                 |
| Browser   | `playwright.config.ts`, `apps/web/e2e/*`                                                        | Authenticated dashboard flows, theme persistence, redirects, empty state, accessibility basics |
| Database  | `supabase/tests/rls_isolation.sql`                                                              | SQL proof of per-user isolation and anonymous denial                                           |
| CI        | `.github/workflows/ci.yml`                                                                      | Format, lint, type-check, test, build, Playwright on pushes and PRs                            |
| Uptime    | `.github/workflows/keep-alive.yml`, `apps/web/app/api/health/route.ts`                          | Weekly Supabase activity without a paid plan                                                   |
| UI        | `apps/web/components/ThemeToggle.tsx`, `apps/web/lib/theme.ts`, `globals.css`, pages/components | Dark mode, empty states, focus rings, skip link, live regions, reduced motion                  |
| Docs      | `README.md`, `docs/phases/phase-6-quality-and-polish.md`, `docs/screenshots/`                   | Architecture diagram, screenshots, setup and verification instructions                         |
| Tooling   | `scripts/capture-dashboard-screenshots.mjs`                                                     | Rebuilds masked login/dashboard/settings screenshots                                           |

### Test strategy

1. **Pure logic first.** Chunking, ranking, snippets, snippet highlighting,
   validation schemas, filters, rate limiting, OAuth callback parsing, and
   theme resolution have no browser or database dependency. They run fast in
   Node under Vitest.
2. **Handlers with fakes.** Route/service tests inject fake Supabase
   repositories, embedding clients, and rate limiters, so failure paths
   (`503`, retries, malformed JSON, missing configuration) are deterministic.
3. **Route-level security.** `route-security.test.ts` imports every protected
   route handler and asserts that requests without `Authorization` or with
   `Basic ...` get `401` and the shared error envelope. `/api/health` is public
   and separately tested for success, degraded, not-configured, and unreachable
   cases.
4. **Real browser flows.** Playwright starts or reuses the Next.js server. The
   authenticated tests sign in against Supabase's password grant for a dedicated
   test user, encode the session into the same chunked `base64-...` cookies
   `@supabase/ssr` uses, and attach them to the browser context. A fix is created
   through `POST /api/fixes`, edited and deleted through the UI, and cleaned up
   through the API even if the test fails.
5. **RLS SQL script.** `supabase/tests/rls_isolation.sql` runs in a rolled-back
   transaction and simulates two authenticated users with
   `request.jwt.claims`; it remains the database-level proof that RLS policies
   work beyond application code.

The tests never log credentials or tokens. The E2E suite skips the
authenticated block with a clear message when `E2E_EMAIL` / `E2E_PASSWORD` (or
the `EVAL_*` fallback) are absent; public login, theme, and redirect checks
still run.

### Theme implementation

- `apps/web/lib/theme.ts` exposes `isTheme`, `resolveTheme`, `nextTheme`,
  and `applyTheme`, plus `THEME_INIT_SCRIPT`.
- A saved value under `localStorage['fixrecall-theme']` wins; otherwise the OS
  `prefers-color-scheme: dark` setting is used.
- `THEME_INIT_SCRIPT` is injected in the document head in `app/layout.tsx`. It
  runs before React hydrates, toggling `.dark` on `<html>`, and
  `<html suppressHydrationWarning>` avoids a mismatch warning.
- Tailwind CSS v4 is configured with
  `@custom-variant dark (&:where(.dark, .dark *));`, so `dark:` utilities follow
  the class rather than a media query. The manual toggle can therefore override
  the OS preference in both directions.
- `color-scheme` is set per theme so native form controls and scrollbars match.
- `prefers-reduced-motion: reduce` suppresses animations, transitions, and
  smooth scrolling.
- `ThemeToggle` is rendered in the dashboard/settings header and on the login
  page. It exposes an accessible label (`Switch to dark mode` /
  `Switch to light mode`), `aria-pressed`, and a visible focus ring.

### UI cleanup and accessibility basics

- Dashboard and settings pages include a visually hidden **Skip to main
  content** link that becomes visible on keyboard focus and targets
  `<main id="main-content">`.
- Navigation uses `<nav aria-label="Dashboard sections">` with `aria-current="page"`
  on the active link.
- Form fields, search input, and tag/domain filters have explicit labels;
  validation errors are linked with `aria-describedby` and `aria-invalid` on the
  extension side.
- Status messages use `role="status"`; failures use `role="alert"`; delete
  confirmation uses `role="alertdialog"` with `aria-labelledby`; async buttons
  expose `aria-busy` and disabled states.
- Cards use `<article>` with `aria-labelledby` pointing at their title.
- Icon-only controls have accessible names; decorative icons are
  `aria-hidden="true"`.
- Focus-visible rings, disabled opacity/cursor, and readable slate/indigo
  contrast are applied consistently across pages.
- Empty states were rewritten to give the next action:
  - **No fixes saved yet** — explains opening the extension side panel, entering
    the error and solution, and selecting **Save fix**.
  - **No fixes match these filters** — suggests clearing or changing filters with
    a **Clear filters** action.
  - **No matching fixes** in extension search — suggests different words or an
    exact saved error code.

### Health endpoint and keep-alive

`GET /api/health` (`apps/web/app/api/health/route.ts`):

- Returns `Cache-Control: no-store` and a JSON body:
  `{ status, auth, database, checkedAt }`.
- Supabase not configured → `503` with all three statuses
  `not_configured`.
- Pings `GET <SUPABASE_URL>/auth/v1/health` with the public `apikey` header and
  `GET <SUPABASE_URL>/rest/v1/fixes?select=id&limit=1` with public apikey +
  bearer headers, each with a 5-second timeout.
- Auth must return 2xx; PostgREST must return a status below 500. Because RLS
  denies anonymous table access, a `401` from PostgREST is treated as reachable
  (the database responded). Both healthy → `200`; otherwise `503 degraded`.
- No secret key is used, so the endpoint is safe to expose.

`.github/workflows/keep-alive.yml`:

- Scheduled `cron: '0 6 * * 1'` (Mondays 06:00 UTC) plus `workflow_dispatch`.
- If repository variable `FIXRECALL_API_URL` is set, runs
  `curl --fail-with-body` against `<FIXRECALL_API_URL>/api/health` with retries.
- Otherwise reads the repository secrets `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and directly checks
  `/auth/v1/health` and `/rest/v1/fixes?select=id&limit=1`.
- If neither is configured, emits a GitHub Actions notice and exits `0` so the
  schedule does not spam failures before deployment.

### CI workflow

`.github/workflows/ci.yml` triggers on `push` and `pull_request` for `main`,
`backend`, and `frontend`, with concurrency cancelation per ref. The job runs on
`ubuntu-latest` with Node.js 22 and npm caching:

1. `npm ci`
2. `npm run format:check`
3. `npm run lint`
4. `npm run typecheck`
5. `npm run test`
6. `npm run build`
7. If `playwright.config.ts` exists: `npx playwright install --with-deps chromium`
   then `npm run test:e2e` with `CI=true` and E2E/Supabase/Gemini secrets.
8. Upload `playwright-report/` when present.

`playwright.config.ts` uses the installed Chrome channel locally and bundled
Chromium in CI (`CI` truthy), retries once in CI, and retains traces/screenshots
on failure. On the `frontend` branch there is no Playwright config, so the E2E
steps are skipped and the same workflow validates the extension build instead.

### Screenshot automation

`scripts/capture-dashboard-screenshots.mjs`:

- Loads `apps/web/.env.local` if present and signs in with the E2E/eval user.
- Opens `/login`, `/dashboard` (light and dark via `localStorage`), and
  `/settings` in a 1280px-wide Chromium context.
- Masks the signed-in email and account ID in the DOM before each dashboard or
  settings screenshot, so no personal account details are committed.
- Writes `docs/screenshots/{login,dashboard,dashboard-dark,settings}.png`.

Run it locally with the backend serving `http://localhost:3000` (or point
`FIXRECALL_API_URL` at another base URL).

---

## 3. Setup and verification

### Local prerequisites

- Node.js 22+, `npm install` completed.
- `apps/web/.env.local` with the Supabase URL, publishable key, and Gemini key
  described in the README.
- A dedicated Supabase email/password user for E2E:
  **Supabase → Authentication → Users → Add user** with **Auto Confirm User**,
  then set `E2E_EMAIL` / `E2E_PASSWORD` (or reuse `EVAL_EMAIL` / `EVAL_PASSWORD`).

### Commands

```bash
npm run format:check   # Prettier check
npm run lint           # ESLint
npm run typecheck      # tsc for web + shared
npm run test           # Vitest (web + shared)
npm run build          # Next.js production build
npm run test:e2e       # Playwright dashboard tests
```

`npm run test:e2e` starts `npm run dev` automatically when no server is on
`http://localhost:3000`. Locally it uses the system Chrome; if Chrome is not
installed, run `npx playwright install chromium` and set
`PLAYWRIGHT_CHANNEL=` or adjust the config.

Without E2E credentials, `npm run test:e2e` runs only the public login/theme/
redirect tests and reports the authenticated tests as skipped. With credentials,
it also verifies filters, edit persistence, delete confirmation, empty state,
skip link, export download, and the account-deletion guard.

### GitHub repository configuration

**Secrets** (Settings → Secrets and variables → Actions → Secrets):

| Secret                                 | Used by                            |
| -------------------------------------- | ---------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | CI dev server, keep-alive fallback |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | CI dev server, keep-alive fallback |
| `GEMINI_API_KEY`                       | CI dev server                      |
| `E2E_EMAIL`                            | Playwright authenticated tests     |
| `E2E_PASSWORD`                         | Playwright authenticated tests     |

**Variables** (same settings page → Variables):

| Variable            | Used by             | Value                                       |
| ------------------- | ------------------- | ------------------------------------------- |
| `FIXRECALL_API_URL` | Keep-alive workflow | Deployed backend base URL (e.g. Vercel URL) |

The CI workflow stays green when E2E secrets are absent, but authenticated
dashboard tests are skipped. Add the secrets to exercise them on every PR.

### Manual acceptance checklist

1. Push a branch or open a PR; confirm the **CI** workflow runs formatting,
   lint, type-check, unit tests, build, and Playwright (if configured).
2. On the Actions tab, run **Keep Supabase active** via **Run workflow**; with
   `FIXRECALL_API_URL` set it should hit `/api/health` and succeed. Remove it
   temporarily to see the Supabase fallback or the clean notice.
3. Visit `http://localhost:3000/api/health` with the backend running and
   Supabase configured: expect `200` and `{ status: "ok", auth: "ok",
database: "ok", checkedAt: ... }`. Temporarily use a wrong Supabase URL to
   see `503 degraded`.
4. Visit `/dashboard`, toggle the theme button, and reload: the chosen theme
   persists without a flash. Clear `localStorage` and set the OS to dark mode:
   the first visit follows the OS setting.
5. On `/dashboard`, press `Tab` immediately after load: the **Skip to main
   content** link appears first and moves focus to the main region.
6. Toggle dark mode on `/login`, `/dashboard`, `/settings`, and while editing a
   fix; text, inputs, error/success banners, selects, and buttons stay readable.
7. Delete all fixes from a disposable account or intercept the list request:
   the three-step empty state appears instead of a blank list.
8. Run `node scripts/capture-dashboard-screenshots.mjs` and confirm the four PNGs
   in `docs/screenshots/` show masked account details.
9. Run `supabase/tests/rls_isolation.sql` in the Supabase SQL Editor; expect
   `PASS: RLS isolation verified ...` and no persisted test rows.

### Automated checks (verified locally)

- `npm run format:check` — pass
- `npm run lint` — pass
- `npm run typecheck` — pass
- `npm run test` — 28 web test files / 172 tests + 1 shared test file / 20 tests, all pass
- `npm run build` — pass
- `npm run test:e2e` — 5 Playwright tests pass (login/theme, signed-out
  redirect, empty state + skip link, filter/edit/delete, export + delete guard)
  against the dedicated test account

---

## 4. What's next

Phase 7 is launch: write the privacy policy (what is stored, what is sent to
Gemini, how to delete data), prepare Chrome Web Store permission justifications
and store screenshots, pay the one-time developer fee, submit the extension,
share a loadable build with 10–20 developers, record a short demo, and collect
real feedback.
