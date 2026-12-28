# FixRecall deployment guide

This guide covers deploying the dashboard/API on the `backend` branch (or the merged
`main` branch), configuring production auth, building the store-ready extension, and
finishing the external Chrome Web Store launch steps.

Nothing here requires buying a domain. A free `*.vercel.app` URL from Vercel works;
if you later attach a custom domain, repeat the URL settings below with the new
domain.

Never commit `.env.local`, paste secrets into chat, or put `GEMINI_API_KEY` /
`SUPABASE_SECRET_KEY` in the extension.

## 1. Production Supabase configuration

The Supabase project is already the shared backend for local development.

1. **Migrations.** In Supabase **SQL Editor**, run every file in
   `supabase/migrations/` in filename order (they are idempotent):
   - `20261221000000_create_core_tables.sql`
   - `20261221000100_enable_rls.sql`
   - `20261225000000_search_functions.sql`
2. **Google OAuth provider.** In Google Cloud Console, the OAuth web client's
   authorized redirect URI remains
   `https://<project-ref>.supabase.co/auth/v1/callback`. Keep the Client ID/Secret in
   Supabase **Authentication -> Providers -> Google** only.
3. **OAuth consent screen.** While the Google app is in **Testing**, add the Google
   accounts you will test with as test users. For public launch, move the app to
   **In production** (or publish it) so any reviewer/user can sign in. Google may
   show an "unverified app" warning until verification is completed; that is normal
   for a small developer tool.
4. **Supabase Auth URL Configuration.** Set **Site URL** to your deployed dashboard
   URL, for example `https://fixrecall.vercel.app`. Add these **Redirect URLs**:
   - `https://<your-vercel-domain>/auth/callback` (dashboard login)
   - `http://localhost:3000/auth/callback` (local dashboard development)
   - `https://<extension-id>.chromiumapp.org/auth/callback` for each extension ID
     you test (unpacked local build AND the Chrome Web Store build)
   - Optional: preview deployment URLs such as
     `https://<preview>.vercel.app/auth/callback` if you sign in on previews.

   The unpacked extension ID is shown at `chrome://extensions`. The Web Store
   assigns a permanent extension ID after the first successful upload; add its
   callback URL before testing the uploaded item. The extension prints the exact
   callback URL in its error message if a redirect URL is missing.

## 2. Deploy the dashboard/API (Vercel)

1. Push the `backend` branch (or `main` after merging).
2. In Vercel, **Add New -> Project**, import the GitHub repository. Choose the
   `backend`/`main` branch and set **Root Directory** to `apps/web` (the repository
   is an npm workspace; Vercel installs from the repository root).
3. Framework preset: **Next.js**. Build command `npm run build`, install command the
   default `npm install` (Vercel detects the workspace lockfile). Node.js 22.x.
4. Add these **Environment Variables** for Production (and Preview if desired):
   - `NEXT_PUBLIC_SUPABASE_URL` — `https://<project-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the public publishable/anon key
   - `GEMINI_API_KEY` — server-only Gemini key
   - `SUPABASE_SECRET_KEY` — server-only secret key, used only by
     `DELETE /api/account`
   - `NEXT_PUBLIC_SUPPORT_EMAIL` — a monitored support/privacy inbox (shown on
     `/privacy` and in the store listing)
   - Optional: `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-001`)
   - Not needed in production: `EVAL_EMAIL` / `EVAL_PASSWORD` / `EVAL_ACCESS_TOKEN`
5. Deploy and verify:
   - `GET https://<your-domain>/api/health` returns `{ "status": "ok", ... }`
   - `https://<your-domain>/login` renders the login page
   - `https://<your-domain>/privacy` renders the privacy policy (make sure the
     support email is not still `support@example.com`)
6. CORS is handled by the backend for any `chrome-extension://<id>` origin, so no
   extra allow-list is required for the extension. Dashboard requests are
   same-origin.

### GitHub Actions configuration

In the GitHub repository **Settings -> Secrets and variables -> Actions**:

**Secrets** (used by CI authenticated Playwright tests):

- `E2E_EMAIL` — dedicated test user's email
- `E2E_PASSWORD` — dedicated test user's password
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `GEMINI_API_KEY`

**Variables**:

- `FIXRECALL_API_URL` — deployed backend origin, e.g.
  `https://fixrecall.vercel.app` (no trailing slash). The weekly keep-alive
  workflow calls `$FIXRECALL_API_URL/api/health`.

If `FIXRECALL_API_URL` is not set, the keep-alive workflow falls back to pinging the
Supabase project directly using the two Supabase secrets.

## 3. Build the release extension

On the `frontend` branch (or `main`), create `apps/extension/.env.local` for a
release build, or pass the same variables in the shell:

```dotenv
WXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
WXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-or-anon-key>
WXT_PUBLIC_API_BASE_URL=https://<your-domain>
```

`apps/extension/wxt.config.ts` derives `host_permissions` from the Supabase URL and
API base URL, so the release manifest should contain only the exact project origin
and deployed API origin (plus `http://localhost:3000/*` only if you build with the
localhost API URL).

```bash
npm ci
npm run build
Get-Content apps/extension/.output/chrome-mv3/manifest.json   # verify permissions/hosts
npm run zip
```

`npm run zip` writes
`apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` (version matches
`apps/extension/package.json`). WXT places `manifest.json` at the zip root, so the
zip can be uploaded to the Chrome Web Store or unzipped and loaded unpacked for
review.

Bump `version` in `apps/extension/package.json` (and `wxt.config.ts` if you keep it
synchronized) for each store update. Never put the `service_role` / secret key,
`GEMINI_API_KEY`, or `SUPABASE_SECRET_KEY` in the extension environment.

### Fresh-profile smoke test before upload

1. Load `apps/extension/.output/chrome-mv3` unpacked in a clean Chrome/Edge profile.
2. Sign in with Google (the deployed `/auth/callback` and extension callback URLs
   must be in Supabase Redirect URLs).
3. On any page, highlight text, right-click, choose **Save to FixRecall**, fill in
   the solution, and save.
4. Search by meaning, click a result, use **Copy** and **Open source**.
5. Open `https://<your-domain>/dashboard` and confirm the same fix appears, then
   test edit/delete, export, and dark mode.
6. Sign out in the side panel and confirm the login screen returns.

The release zip is at `apps/extension/.output/fixrecallextension-0.1.0-chrome.zip`.
If you want a labeled copy for sharing, copy it to
`fixrecall-extension-0.1.0-review.zip` outside the repository (or in an ignored
folder) — the zip contents are identical. Do not rename files inside the zip.

## 4. Submit to the Chrome Web Store

1. Create/verify a Chrome Web Store developer account and pay the one-time **$5**
   registration fee: <https://chrome.google.com/webstore/devconsole>.
2. Prepare the listing assets and answers from the `frontend` branch `docs/store/`:
   - `listing.md` — name, descriptions, category, single-purpose statement
   - `permissions.md` — justification for every permission and host permission
   - `privacy-practices.md` — privacy tab answers and certification
   - `docs/screenshots/store/` — three 1280x800 screenshots and the 440x280 promo tile
3. In the developer dashboard, **New item** -> upload the zip built in step 3.
4. Fill the **Store listing** tab using `listing.md`. Use the deployed privacy policy
   URL (`https://<your-domain>/privacy`) wherever the dashboard asks for a privacy
   policy.
5. Fill the **Privacy practices** tab using `privacy-practices.md` and
   `permissions.md`. If the review team questions a permission, quote the exact
   user action from `permissions.md`.
6. Add the 60-second demo video URL (see `docs/store/demo-video-script.md`) when the
   dashboard offers the video field.
7. Submit for review. Review can take from hours to several days. Address any
   reviewer email promptly; common causes are missing redirect URLs, a placeholder
   support email, or a permission that is not explained.

## 5. Share with reviewers/friends and collect feedback

While the store review is pending (or immediately after submission), share the
unpacked build zip and the instructions in `docs/store/testing-and-feedback.md`
with 10-20 developers. Collect responses with `docs/store/feedback.md` (or the
GitHub feedback issue template) and fix high-signal bugs before a follow-up store
release.

Note: a build compiled against `http://localhost:3000` needs that local backend
running. For external reviewers, deploy the backend first, rebuild the extension
with `WXT_PUBLIC_API_BASE_URL=https://<your-domain>`, and share that zip.

## 6. Post-launch checklist

- [ ] Backend deployed; `/api/health`, `/login`, `/privacy` return successfully.
- [ ] `NEXT_PUBLIC_SUPPORT_EMAIL` replaced with a real inbox.
- [ ] Supabase production Site URL and Redirect URLs include the deployed dashboard
      and extension callbacks; Google OAuth app is published/public.
- [ ] GitHub Actions secrets and `FIXRECALL_API_URL` configured; CI and keep-alive
      workflows pass.
- [ ] Extension built against deployed origins; release manifest checked.
- [ ] Store listing, screenshots, promo tile, permission justifications, privacy
      practices, and demo video submitted.
- [ ] Review build shared with 10-20 developers; feedback collected and triaged.
- [ ] Extension live or in review; install from the store in a clean profile and
      smoke-test login -> save -> search -> dashboard.
