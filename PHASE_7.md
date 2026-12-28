# FixRecall Phase 7 - Launch (Backend)

**What changed:** FixRecall now has the repository-side launch kit. The dashboard
serves a public privacy policy at `/privacy` that explains what is stored, what is
sent to Gemini, and how to delete data. The backend branch also contains the
production deployment guide, environment variable updates, refreshed privacy
screenshot, and tests for the new page. The Chrome Web Store listing copy,
permission justifications, store-sized screenshots, tester guide, feedback form,
and demo-video script live on the `frontend` branch under `docs/store/`.

The remaining Phase 7 work is external and must be done with your own accounts:
deploy the backend, pay the Chrome Web Store developer fee, submit the extension,
record the 60-second demo video, and collect feedback from real testers.

---

## 1. Layman's terms

### Before Phase 7

- FixRecall worked locally and in tests, but there was no public privacy policy
  page to link from the Chrome Web Store listing.
- There was no step-by-step production checklist for Supabase redirect URLs, Vercel
  environment variables, or GitHub Actions secrets.
- It was unclear what a reviewer would see for each permission or how friends
  should test the build.

### After Phase 7 (repository side)

#### A public privacy policy page

- `/privacy` is reachable without signing in, works with the same light/dark theme
  as the rest of the dashboard, has a skip link, and links back to sign in.
- It explains, in plain language:
  - the account email and ID shared by Google sign-in through Supabase;
  - the fixes and embeddings saved to Supabase;
  - the search queries, result IDs, and result clicks recorded for quality;
  - local browser data (session, pending capture, theme);
  - what is sent to Google Gemini (`gemini-embedding-001`) and that the free tier
    may use that content to improve Google's products;
  - how to export fixes and permanently delete the account and data from
    **Settings**.
- Login, dashboard, and settings pages now link to `/privacy` in their footers.
- The contact address is configured with `NEXT_PUBLIC_SUPPORT_EMAIL` so you can
  replace the placeholder with a real inbox before applying to the store.

#### A deployment guide

`docs/deployment.md` walks through the remaining launch setup without buying a
domain: duplicate the final Supabase migrations, configure Google OAuth and the
production redirect URLs, deploy the Next.js app to Vercel with the right
environment variables, build the extension against the deployed API, configure
GitHub Actions secrets for CI and keep-alive, submit to the Chrome Web Store, and
run the final smoke tests.

#### Tests and screenshots

- `apps/web/lib/privacy.test.ts` verifies support-email fallback and trimming.
- The Playwright dashboard suite opens `/privacy` from the login page, checks key
  policy sections, and returns to login.
- `scripts/capture-dashboard-screenshots.mjs` now captures `docs/screenshots/privacy.png`
  from the production build with masked account data.

### Simple analogy

The extension and API are the **shop**. Phase 7 adds the **licence and rules sheet
on the front door** (the privacy policy), the **opening checklist for the new
premises** (deployment guide), and the **store paperwork** (on the `frontend`
branch). Paying the fee, unlocking the door, and inviting customers is still a
manual step.

---

## 2. Technical explanation

### Components touched (backend branch)

| Layer      | Component                                                                         | Responsibility                                                                     |
| ---------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Privacy UI | `apps/web/app/privacy/page.tsx`                                                   | Public, static policy page with dark mode, accessible headings, mailto link        |
| Contact    | `apps/web/lib/privacy.ts`, `apps/web/lib/privacy.test.ts`                         | `getSupportEmail()` from `NEXT_PUBLIC_SUPPORT_EMAIL`, placeholder fallback + tests |
| Links      | `app/login/page.tsx`, `app/dashboard/page.tsx`, `app/settings/page.tsx`           | Footer links to `/privacy`                                                         |
| Docs       | `PRIVACY.md`, `docs/deployment.md`, `docs/phases/phase-7-launch.md`, `PHASE_7.md` | Policy source text, deployment/store launch guide, phase write-ups                 |
| Config     | `apps/web/.env.example`                                                           | Documents `NEXT_PUBLIC_SUPPORT_EMAIL`                                              |
| Tests      | `e2e/dashboard.spec.ts`, `scripts/capture-dashboard-screenshots.mjs`              | Playwright coverage for public privacy page + refreshed screenshot                 |
| Assets     | `docs/screenshots/privacy.png`                                                    | Store/README privacy screenshot from production build                              |

Extension-side launch work lives on `frontend`: `wxt.config.ts` derives narrow
`host_permissions` from the configured Supabase and API origins, and `docs/store/`
contains listing copy, permission justifications, privacy-practices answers, tester
instructions, feedback questions, store screenshots, and the demo-video script.

### Privacy implementation notes

- `/privacy` is a Server Component with no auth check and no Supabase client call,
  so it is prerendered at build time (`○ /privacy` in the Next.js route table).
- The existing `proxy.ts` matcher still runs for page routes but `updateSession`
  returns early when Supabase is not configured and never redirects on `/privacy`.
  The page is therefore public in both configured and unconfigured environments.
- `getSupportEmail()` reads `NEXT_PUBLIC_SUPPORT_EMAIL` at build/render time and
  trims blank values, falling back to `support@example.com`. Replace the env value
  before submitting to the store.
- Policy statements match the actual schema and routes: `fixes`, `search_events`,
  RLS-scoped user clients, and the admin key only in `DELETE /api/account`; the
  extension keeps the Supabase session and pending capture in
  `chrome.storage.local`, the dashboard keeps the session in Supabase SSR cookies,
  and both store the theme choice in `localStorage`. The policy describes only
  Gemini embeddings (`gemini-embedding-001`, 768 dims) on save/edit/search.
- Free-tier Gemini data-use caveat is called out explicitly to avoid overpromising
  confidentiality and to warn users not to save secrets.

### Verification

- `npm run format:check`, `npm run lint`, `npm run typecheck` - pass
- `npm run test` - 174 web + 20 shared Vitest tests pass
- `npm run build` - production build succeeds; `/privacy` is static
- `npm run test:e2e` - 6 Playwright specs pass, including public `/privacy` flow
- Screenshots recaptured from `npm run start` (production) with masked account
  details

---

## 3. What is still left (external launch checklist)

1. Deploy the backend (Vercel free tier works) and set production environment
   variables, including a real `NEXT_PUBLIC_SUPPORT_EMAIL`.
2. Update Supabase Auth **Site URL** and **Redirect URLs** for the deployed
   dashboard and the store/unpacked extension callback; publish the Google OAuth
   consent screen.
3. Set GitHub Actions secrets and the `FIXRECALL_API_URL` repository variable.
4. Build the release extension with `WXT_PUBLIC_API_BASE_URL` set to the deployed
   HTTPS URL, verify the manifest hosts, and create the store zip.
5. Create/verify the Chrome Web Store developer account and pay the one-time $5
   fee; upload the zip, listing copy, screenshots, promo tile, permission
   justifications, privacy practices, and privacy policy URL from `frontend`.
6. Record the 60-second demo video from `docs/store/demo-video-script.md` and add
   its URL to the listing.
7. Share the review zip with 10-20 developers using
   `docs/store/testing-and-feedback.md` and collect responses with
   `docs/store/feedback.md`.
8. After approval, install from the store in a clean Chrome profile and smoke-test
   login -> save -> search -> dashboard.

Done when the extension is live (or in review), the demo video exists, and real
feedback has been collected.
