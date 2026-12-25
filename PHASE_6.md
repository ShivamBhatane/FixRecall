# FixRecall Phase 6 — Quality, Tests, CI & Polish

**What changed:** FixRecall now has an automated safety net. The extension's tricky
logic (API clients, OAuth parsing, form validation, search helpers, highlighting,
pending captures, theme resolution) is covered by Vitest, and the backend branch adds
handler/API/RLS tests plus Playwright dashboard flows. GitHub Actions runs formatting,
lint, type-check, unit tests, and the production build on every push and pull request.
A weekly scheduled workflow pings Supabase so a free project does not pause. The side
panel also received a real dark mode, clearer empty states, and accessibility basics.

---

## 1. Layman's terms

### Before Phase 6

- The features worked, but there was no single command or CI pipeline that checked
  formatting, types, lint, tests, and the production build together.
- The side panel was light-only, and some controls were hard to use with a keyboard or
  screen reader.
- Empty lists did not explain how to save a first fix.
- Free Supabase projects pause after seven days without activity, which could break a
  demo or a shared build.

### After Phase 6

#### A repeatable test suite

- **Extension unit tests** (60 tests in 8 files) cover the API client and error
  mapping, OAuth callback parsing and friendly auth errors, form validation, domain
  and date helpers, search helpers (copy text, ranking-key navigation, query
  normalization), highlighted search matches, pending-capture storage, and theme
  resolution/persistence.
- **Shared schema tests** (20 tests) cover the Zod request/response shapes used by both
  the extension and the backend.
- **Backend branch tests** cover embedding chunking, Gemini retries, search ranking
  and snippets, validation, handlers and services, rate limiting, every API route's
  auth behavior, the RLS isolation SQL proof, and Playwright dashboard flows.

#### One CI pipeline

Every push or pull request to `main`, `backend`, or `frontend` runs the same sequence:

1. Install dependencies.
2. Check formatting and lint.
3. Type-check.
4. Run unit tests.
5. Build (extension bundle on `frontend`, Next.js dashboard on `backend`).
6. On branches with a Playwright config, run browser tests.

A red check now means a regression was caught before merge.

#### A weekly wake-up call for Supabase

A free scheduled GitHub Actions workflow calls the backend's public `GET /api/health`
endpoint every Monday. That endpoint pings Supabase Auth and PostgREST, which counts
as project activity. If the API is not deployed yet, the workflow can ping the
Supabase endpoints directly. If nothing is configured, it prints a notice and exits
cleanly.

#### Dark mode and polish

- A sun/moon button in the side-panel header switches between light and dark themes.
  The choice is saved in the panel's `localStorage` and restored before React's first
  render, so the panel does not flash light when opened in dark mode.
- Dark mode uses deep slate surfaces with indigo/violet accents and readable light
  text — not a flat grayscale inversion.
- The empty list now explains the two ways to save a first fix; the no-results state
  suggests rephrasing or pasting the exact error code.
- Form fields have labels linked to validation errors, async buttons expose busy and
  disabled states, status and error banners are announced to screen readers, and
  keyboard users get a skip link and visible focus rings. Motion is reduced when the
  OS asks for it.
- The footer no longer shows a stale "Phase 5" label.

### Simple analogy

Phase 5 built the filing cabinet and the dashboard. Phase 6 adds the **inspection
checklist** (unit tests), the **automatic fire drill** (CI), the **night watchman**
who wakes the database once a week (keep-alive), and a **comfortable pair of glasses**
(theme, wording, keyboard access) so the side panel is pleasant to use in any light.

---

## 2. Technical explanation

### Components touched

| Layer  | Component                                                                                   | Responsibility                                                                                  |
| ------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Theme  | `apps/extension/lib/theme.ts`, `theme.test.ts`, `components/ThemeToggle.tsx`                | Saved/system theme resolution, pre-paint initialisation, persisted toggle in the header         |
| UI     | `App.tsx`, side panel components, `Icons.tsx`, `style.css`, `main.tsx`                      | Dark palette, empty-state wording, skip link, labels, live regions, focus rings, reduced motion |
| Tests  | `apps/extension/lib/*.test.ts` (8 files / 60 tests) + `packages/shared` (20)                | API client, OAuth, form, domain, search, highlight, storage, theme, and shared schema logic     |
| CI     | `.github/workflows/ci.yml`                                                                  | Format, lint, type-check, test, build, conditional Playwright on pushes and PRs                 |
| Uptime | `.github/workflows/keep-alive.yml`                                                          | Weekly Supabase activity via `GET /api/health` or direct Supabase probes                        |
| Docs   | `README.md`, `PHASE_6.md`, `docs/phases/phase-6-quality-and-polish.md`, `docs/screenshots/` | Architecture diagram, extension screenshots, setup and verification instructions                |

Backend-only Phase 6 pieces live on the `backend` branch: API route tests,
`route-security.test.ts`, `GET /api/health`, `lib/theme.ts`, `ThemeToggle.tsx`,
Playwright config/specs, `scripts/capture-dashboard-screenshots.mjs`, and the RLS SQL
test.

### Test strategy

1. **Pure logic first.** Form validation, search helpers, highlighting, domain/date
   helpers, OAuth callback parsing, pending-capture storage, and theme resolution have
   no browser UI dependency and run fast under Vitest.
2. **Mocked API client.** `lib/api.test.ts` stubs `fetch` to verify bearer headers,
   JSON envelopes, status-to-message mapping, `204` handling, search/click requests,
   and error descriptions without a network.
3. **Theme helpers.** `lib/theme.test.ts` uses fake root/storage objects to verify
   saved-vs-OS precedence, toggling, class application, and resilience to throwing
   storage.
4. **Backend branch.** Handler/service tests inject fake repositories and embedding
   clients; route tests assert every protected endpoint rejects missing or non-Bearer
   tokens with `401 unauthorized`; Playwright signs in via Supabase's password grant,
   injects the SSR cookie, and drives login, theme persistence, redirect, empty state,
   skip link, filters, edit/reload, delete, JSON export, and delete-account guard.
5. **RLS SQL script.** `supabase/tests/rls_isolation.sql` (backend branch) runs in a
   rolled-back transaction, simulates two users with `request.jwt.claims`, and proves
   account A cannot read or change account B's rows.

The tests never log credentials or tokens.

### Theme implementation

- `apps/extension/lib/theme.ts` exposes `isTheme`, `resolveTheme`, `nextTheme`,
  `applyTheme`, `currentTheme`, `readStoredTheme`, `writeStoredTheme`, and `initTheme`.
  The storage key is `fixrecall-theme`.
- A saved value from `localStorage` wins; otherwise `prefers-color-scheme: dark`
  decides. Storage exceptions are swallowed so a locked-down environment still toggles
  for the session.
- `main.tsx` calls `initTheme()` before `createRoot(...).render(...)`, so the `.dark`
  class is on `<html>` before React's first paint and opening the panel in dark mode
  has no light flash.
- Tailwind CSS v4 is configured with
  `@custom-variant dark (&:where(.dark, .dark *));` in `style.css`, so `dark:` utilities
  follow the class rather than a media query. `color-scheme` is set per theme, and
  `prefers-reduced-motion: reduce` suppresses animations, transitions, and smooth
  scrolling.
- `ThemeToggle` renders in the gradient header (`onGradient` styling) with
  `aria-label`/`title` (`Switch to dark mode` / `Switch to light mode`),
  `aria-pressed`, and a visible focus ring. It initialises from the DOM class and
  syncs in an effect.

### UI cleanup and accessibility basics

- `App.tsx` renders a visually hidden **Skip to main content** link that appears on
  focus and targets `<main id="main-content">` on every view (loading, login, signed
  in).
- The signed-in header uses a compact account card with avatar initial, masked-width
  email line, labeled sign-out button, and `role="alert"` auth errors.
- `SaveForm` uses a `<form>` with labeled inputs (`htmlFor`/`id`), `aria-invalid`,
  and `aria-describedby` pointing to error paragraphs for each field; buttons expose
  `aria-busy`/disabled while saving; success and error banners use `role="status"` or
  `role="alert"`.
- `FixList` renders `<section aria-labelledby>`, `<article>` cards with headings,
  `aria-label` counts, accessible retry controls, and explicit loading/empty/error
  states.
- `SearchPanel` labels the search box, exposes accessible names on icon-only buttons
  (clear, copy, open source), marks the active result with `aria-current`, renders
  highlighted `<mark>` segments, and announces loading/error/no-result states.
- Decorative icons are `aria-hidden="true"`; focus-visible rings, disabled
  opacity/cursor, and readable slate/indigo contrast are applied consistently.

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
7. If `playwright.config.ts` exists: install Chromium and run `npm run test:e2e`
   with E2E/Supabase/Gemini secrets, then upload `playwright-report/`.

On the `frontend` branch there is no Playwright config, so the E2E steps are skipped
and `npm run build` produces the extension bundle with WXT. The workflow file is
identical on both branches to keep consolidation simple.

### Keep-alive workflow

`.github/workflows/keep-alive.yml` (identical on both branches):

- Scheduled `cron: '0 6 * * 1'` (Mondays 06:00 UTC) plus `workflow_dispatch`.
- If repository variable `FIXRECALL_API_URL` is set, runs
  `curl --fail-with-body` against `<FIXRECALL_API_URL>/api/health` with retries.
- Otherwise reads repository secrets `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and directly checks `/auth/v1/health` and
  `/rest/v1/fixes?select=id&limit=1` (a PostgREST status below 500 — including RLS
  `401` — counts as reachable).
- If neither is configured, emits a GitHub Actions notice and exits `0` so the
  schedule does not spam failures before deployment.

### Extension screenshots

- `docs/screenshots/extension-login.png` — sign-in screen.
- `docs/screenshots/extension-save.png` — signed-in side panel top: header, account
  card, save form.
- `docs/screenshots/extension-fixes.png` — saved-fixes list.
- `docs/screenshots/extension-dark.png` — dark mode persisted after reload.

Captured from the production build (`apps/extension/.output/chrome-mv3`) loaded in a
persistent Edge/Chromium context driven by Playwright, with the test user's email and
avatar initial masked in the DOM before each signed-in capture.

---

## 3. Setup and verification

### Local prerequisites

- Node.js 22+, `npm install` completed.
- `apps/extension/.env.local` with `WXT_PUBLIC_SUPABASE_URL`,
  `WXT_PUBLIC_SUPABASE_ANON_KEY`, and `WXT_PUBLIC_API_BASE_URL=http://localhost:3000`.
- The `backend` branch running on `http://localhost:3000` with a signed-in test account
  and at least one saved fix for the signed-in screenshots.

### Commands

```bash
npm run format:check   # Prettier check
npm run lint           # ESLint
npm run typecheck      # tsc for extension + shared
npm run test           # Vitest (extension 60 + shared 20)
npm run build          # WXT production build
```

### GitHub repository configuration

**Secrets** (Settings → Secrets and variables → Actions → Secrets):

| Secret                                 | Used by                                    |
| -------------------------------------- | ------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | Backend CI dev server, keep-alive fallback |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Backend CI dev server, keep-alive fallback |
| `GEMINI_API_KEY`                       | Backend CI dev server                      |
| `E2E_EMAIL`                            | Backend Playwright authenticated tests     |
| `E2E_PASSWORD`                         | Backend Playwright authenticated tests     |

**Variables:**

| Variable            | Used by             | Value                                       |
| ------------------- | ------------------- | ------------------------------------------- |
| `FIXRECALL_API_URL` | Keep-alive workflow | Deployed backend base URL (e.g. Vercel URL) |

### Manual acceptance checklist

1. Push a branch or open a PR; confirm **CI** runs formatting, lint, type-check, unit
   tests, and the extension build, and is green.
2. On the Actions tab, run **Keep Supabase active** via **Run workflow**; confirm it
   succeeds or prints the configuration notice.
3. Rebuild and reload the extension; open the side panel and toggle the header
   sun/moon button. The header icon updates, the panel switches to the slate/indigo
   dark palette, and reloading the side panel (or reopening Chrome) keeps the chosen
   theme without flashing light.
4. Clear `localStorage` for the extension page and set the OS to dark mode: the panel
   opens in dark mode.
5. In the side panel, press `Tab` from the top: the **Skip to main content** link
   appears and moves focus to the main region.
6. Submit the empty save form: field errors are linked to their inputs and announced;
   fix them and save; the success banner is read as a status.
7. Search for gibberish: the no-results state suggests rephrasing or pasting the
   exact error code. Clear the search to return to the saved-fixes list.
8. Sign in with an account that has no fixes: the empty state explains the two ways
   to save a first fix.
9. Edit `apps/extension/lib/theme.ts` or `search.ts` to break a helper and run
   `npm run test`: Vitest fails on the corresponding test.
10. Toggle dark mode, run the form validation, and navigate search results using only
    the keyboard; all focus rings and controls remain visible.

### Automated checks (verified locally)

- `npm run format:check` — pass
- `npm run lint` — pass
- `npm run typecheck` — pass
- `npm run test` — 8 extension test files / 60 tests + 1 shared test file / 20 tests, all pass
- `npm run build` — pass (production extension built to `apps/extension/.output/chrome-mv3`)
- Side panel loaded in Chromium via Playwright: login renders, sign-in session loads
  fixes, theme toggle persists across reload, no page errors

---

## 4. What's next

Phase 7 is launch: write the privacy policy (what is stored, what is sent to Gemini,
how to delete data), prepare Chrome Web Store permission justifications and store
screenshots, pay the one-time developer fee, submit the extension, share a loadable
build with 10–20 developers, record a short demo, and collect real feedback.
