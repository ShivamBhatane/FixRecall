# FixRecall Phase 7 — Launch

**What changed:** FixRecall now has its complete repository-side launch kit. The
dashboard serves a public privacy policy at `/privacy` explaining what is stored,
what is sent to Gemini, and how to delete data. The extension build requests only
the exact Supabase project and FixRecall API origins instead of every
`*.supabase.co` host. Store-ready 1280x800 screenshots and a 440x280 promo tile
are captured from the real production side panel. Copy-ready Chrome Web Store
listing text, permission justifications, privacy-practices answers, tester
instructions, a feedback form, a GitHub feedback issue template, a 60-second
demo-video storyboard, and a full deployment guide are included. A store/review
zip can be built with `npm run zip`.

The remaining Phase 7 work is external and requires your accounts: deploy the
backend, pay the Chrome Web Store developer fee, submit the extension, record the
60-second demo video, share the review build with 10–20 developers, and collect
real feedback.

---

## 1. Layman's terms

### Before Phase 7

- There was no public privacy policy to link from the Chrome Web Store listing and
  no plain-language explanation of what goes to Gemini.
- The extension asked for access to every `*.supabase.co` host, which looked broad
  to a store reviewer.
- Store screenshots were narrow side-panel captures, not the required 1280x800
  images and 440x280 promo tile.
- There was no listing copy, no answer sheet for permission prompts, no tester
  guide, no feedback form, no demo-video script, and no deployment checklist.

### After Phase 7 (repository side)

#### A public privacy policy

- `/privacy` is reachable without signing in, works in light and dark mode, has a
  skip link and a back-to-sign-in link, and is linked from the login, dashboard,
  and settings footers.
- It covers account email/ID from Google sign-in through Supabase, saved fixes and
  embeddings, search queries/result IDs/click tracking, local browser storage
  (`chrome.storage.local`, Supabase cookies, `localStorage` theme), what is sent to
  Gemini (`gemini-embedding-001`), the free-tier Gemini data-use caveat, sharing
  with Supabase/Google/Vercel, retention, JSON export, and permanent account
  deletion from Settings.
- The contact email is configured with `NEXT_PUBLIC_SUPPORT_EMAIL` (fallback
  `support@example.com` for local development). Replace it with a monitored inbox
  before store submission.

#### A production deployment guide

`docs/deployment.md` walks through everything without buying a domain (a free
Vercel URL works): production Supabase migrations, Google OAuth consent screen and
published status, deployed dashboard and extension callback URLs, Vercel
environment variables, GitHub Actions secrets/variable, release extension build
and manifest inspection, Chrome Web Store submission, fresh-profile smoke test,
and the post-launch checklist.

#### Chrome Web Store assets and answers

- `docs/store/listing.md` — name, 104-character short description, detailed
  description, category (`Developer Tools`), single-purpose statement, asset
  order, release notes.
- `docs/store/permissions.md` — plain-language justification for `contextMenus`,
  `storage`, `activeTab`, `scripting`, `identity`, `clipboardWrite`, `sidePanel`,
  and both host permissions, plus permissions not requested and the no-remote-code
  answer.
- `docs/store/privacy-practices.md` — privacy tab checklist, data-use matrix,
  retention/deletion, privacy policy URL, certification notes.
- `docs/store/testing-and-feedback.md` — message to testers, install steps,
  10-minute review checklist, known limitations.
- `docs/store/feedback.md` and `.github/ISSUE_TEMPLATE/feedback.yml` — rating
  questions, bug template, triage guide, and issue form.
- `docs/store/demo-video-script.md` — 60-second storyboard with captions, optional
  voiceover, shot checklist, recording/editing tips.
- `docs/screenshots/store/` — three 1280x800 slides
  (`01-save-a-fix-1280x800.png`, `02-search-by-meaning-1280x800.png`,
  `03-dark-mode-1280x800.png`) and `promo-small-440x280.png`, plus refreshed
  side-panel screenshots `docs/screenshots/extension-*.png`.

#### Narrower permissions and a shareable zip

- `apps/extension/wxt.config.ts` parses `.env`/`.env.local` and derives
  `host_permissions` from `WXT_PUBLIC_SUPABASE_URL` and
  `WXT_PUBLIC_API_BASE_URL`, so a release build requests only
  `https://<project-ref>.supabase.co/*` and `https://<your-domain>/*`. Local
  development uses `http://localhost:3000/*`; missing/invalid env falls back to the
  broader original values so local setup still works.
- `npm run zip` writes
  `apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` with
  `manifest.json` at the zip root. It can be uploaded to the Chrome Web Store or
  unzipped and loaded via **Load unpacked**. A friendlier local copy is kept at
  `release/fixrecall-extension-0.1.0-review.zip` (ignored by git; same contents).
- A build made against `http://localhost:3000` only works while the local backend
  is running. Deploy the backend first and rebuild with the HTTPS URL for
  reviewers who do not run the backend.

### Simple analogy

The extension and API are the **shop**. Phase 7 adds the **licence and rules sheet
on the front door** (privacy policy), the **opening checklist for the new
premises** (deployment guide), the **storefront sign and product photos** (listing
copy, screenshots, promo tile), the **counter explanation** (permission
justifications), and the **review pack for friends** (tester guide, feedback form,
zip). Handing the paperwork to the Chrome Web Store and inviting the first
customers is still a manual step.

---

## 2. Technical explanation

### Components touched (merged `main`)

| Layer         | Component                                                                                               | Responsibility                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Privacy UI    | `apps/web/app/privacy/page.tsx`, `apps/web/lib/privacy.ts`, `privacy.test.ts`, `PRIVACY.md`             | Public static policy page, support-email config + tests, source text                                                                                    |
| Privacy links | `apps/web/app/login/page.tsx`, `dashboard/page.tsx`, `settings/page.tsx`                                | Footer links to `/privacy`                                                                                                                              |
| Manifest      | `apps/extension/wxt.config.ts`, `apps/extension/.env.example`                                           | Derive exact Supabase/API origins for `host_permissions`; `sidePanel` added by WXT                                                                      |
| Store docs    | `docs/store/{listing,permissions,privacy-practices,testing-and-feedback,feedback,demo-video-script}.md` | Listing fields, justifications, privacy tab answers, tester guide, feedback form, 60s demo script                                                       |
| Store assets  | `scripts/capture-store-screenshots.mjs`, `docs/screenshots/store/*.png`                                 | Playwright capture of production side panel → composited 1280x800 slides + 440x280 promo tile                                                           |
| Tester issue  | `.github/ISSUE_TEMPLATE/feedback.yml`                                                                   | GitHub feedback issue form                                                                                                                              |
| Deployment    | `docs/deployment.md`                                                                                    | Production Supabase, Vercel, GitHub Actions, release build, store submission, smoke tests                                                               |
| Tests         | `apps/web/e2e/dashboard.spec.ts`, `scripts/capture-dashboard-screenshots.mjs`                           | Public `/privacy` Playwright spec; refreshed `docs/screenshots/privacy.png` and other dashboard screenshots from production build                       |
| Config/docs   | root `package.json`, `eslint.config.js`, `README.md`, `PRIVACY.md`, `docs/phases/phase-7-launch.md`     | Scripts (`zip`, `screenshots:store`, `dev:web`, `dev:extension`, `build:web`, `build:extension`), merged docs, `.env.example` updates, launch write-ups |

### Privacy implementation notes

- `/privacy` is a Server Component with no auth check and no Supabase client call,
  so Next.js prerenders it (`○ /privacy`). `proxy.ts` still runs for page routes
  but never redirects this page.
- `getSupportEmail()` trims `NEXT_PUBLIC_SUPPORT_EMAIL`, falling back to
  `support@example.com`. Replace the env value before submission.
- Policy statements match actual code: `fixes`/`search_events` with RLS-scoped user
  clients; admin key only in `DELETE /api/account`; extension uses
  `chrome.storage.local` for session/pending capture; dashboard uses Supabase SSR
  cookies; theme uses `localStorage`; Gemini embeddings
  (`gemini-embedding-001`, 768 dims) are generated on save/edit/search.
- Free-tier Gemini data-use caveat and a warning not to save secrets are explicit.

### Host permission derivation

`wxt.config.ts` parses `.env`/`.env.local` before WXT's own env load because the
manifest is resolved from the config file. For each URL it validates protocol
`http:`/`https:` and uses `origin/*`, falling back to
`https://*.supabase.co/*` (Supabase) or `http://localhost:3000/*` (API) when unset
or invalid. Verified production build manifest with local env:

```json
{
  "permissions": [
    "contextMenus",
    "storage",
    "activeTab",
    "scripting",
    "identity",
    "clipboardWrite",
    "sidePanel"
  ],
  "host_permissions": ["https://<project-ref>.supabase.co/*", "http://localhost:3000/*"]
}
```

A release build replaces the localhost entry with the deployed HTTPS API origin.

### Store screenshot capture pipeline

`scripts/capture-store-screenshots.mjs` (run via `npm run screenshots:store`):

1. Signs in the dedicated test user via Supabase password grant.
2. Launches Edge (`msedge` by default on Windows because branded Chrome ignores
   `--load-extension`) with the production `.output/chrome-mv3` build loaded.
3. Seeds the Supabase session in `chrome.storage.local`, fills the save form with a
   realistic CORS example, masks email/avatar, and captures the side panel.
4. Searches by meaning, captures results, then enables dark mode, reloads to verify
   persistence, and captures the saved-fixes list.
5. Composes each 420x760 capture into a 1280x800 marketing slide via HTML/CSS in
   Playwright, and renders the 440x280 promo tile with the 128px icon.

Requires `apps/extension/.env.local` and `apps/web/.env.local` plus a running
backend at `http://localhost:3000` for search. Store outputs are checked in under
`docs/screenshots/store/`; the script is not part of CI (no secrets in core CI).

### Packaging

`npm run zip` runs `wxt zip` and writes
`apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` (version from
`apps/extension/package.json`). Inspected contents:

```text
manifest.json
background.js
sidepanel.html
chunks/sidepanel-*.js
assets/sidepanel-*.css
icon/16.png, 32.png, 48.png, 128.png
```

The zip has `manifest.json` at its root: upload-ready for Chrome Web Store and
unpack-ready for testers. `.output/` and `release/` are git-ignored.

### Verified locally (merged `main`)

- `npm run format:check`, `npm run lint`, `npm run typecheck` — pass
- `npm run test` — 174 web tests (29 files) + 60 extension tests (8 files) + 20
  shared tests pass (254 total)
- `npm run build` — both `build:web` (Next.js production, `/privacy` static) and
  `build:extension` (WXT) pass
- `npm run test:e2e` — 6 Playwright specs pass, including public `/privacy` flow
- `npm run screenshots:store` — 3 × 1280x800 PNG + 440x280 PNG generated from the
  production extension build in Edge
- `npm run zip` — zip created and inspected
- Dashboard/extension screenshots recaptured from production builds with masked
  account details and no Next dev badge

### Branch history

Phase 7 was implemented on both branches and merged into `main`:

- `backend`: `/privacy` page, `PRIVACY.md`, privacy tests/Playwright spec,
  `docs/deployment.md`, `docs/screenshots/privacy.png`, refreshed login/settings
  screenshots, README.
- `frontend`: manifest host-permission derivation, store docs, screenshots + promo
  tile, demo script, tester kit, feedback issue template, `zip`/`screenshots:store`
  scripts, README.

---

## 3. What is still left (external launch checklist)

1. Deploy the backend (Vercel free tier works) using `docs/deployment.md`; set
   production environment variables including a real `NEXT_PUBLIC_SUPPORT_EMAIL`
   and `SUPABASE_SECRET_KEY`.
2. Update Supabase Auth **Site URL** and **Redirect URLs** for the deployed
   dashboard and the unpacked/store extension callback; publish the Google OAuth
   consent screen.
3. Set GitHub Actions secrets (`E2E_EMAIL`, `E2E_PASSWORD`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `GEMINI_API_KEY`) and repository variable `FIXRECALL_API_URL`.
4. Rebuild the extension with `WXT_PUBLIC_API_BASE_URL=https://<your-domain>`,
   verify the manifest hosts, and run `npm run zip`.
5. Create/verify the Chrome Web Store developer account and pay the one-time $5
   fee; upload the zip and fill the listing with `docs/store/` copy, screenshots,
   promo tile, permission justifications, privacy-practices answers, and
   `https://<your-domain>/privacy`.
6. Record/upload the 60-second demo video from `docs/store/demo-video-script.md`
   and add its URL to the listing; submit for review and answer reviewer feedback.
7. Share the review zip and `docs/store/testing-and-feedback.md` with 10–20
   developers; collect responses with `docs/store/feedback.md` or the feedback issue
   template.
8. After approval, install from the store in a clean Chrome profile and smoke-test
   login → save → search → dashboard.

**Done when:** the extension is live or in review, the 60-second demo video exists,
and real developer feedback has been collected.
