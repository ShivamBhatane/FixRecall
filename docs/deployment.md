# Deployment

This guide covers deploying the FixRecall dashboard/API to Vercel, configuring production Supabase authentication, building the release extension, and running a final smoke test. No custom domain is required; a free `*.vercel.app` URL works.

Never commit `.env.local`, paste secrets into chat, or put `GEMINI_API_KEY` or `SUPABASE_SECRET_KEY` in the extension.

## 1. Production Supabase

1. In the Supabase **SQL Editor**, run the migrations in filename order:

   - `supabase/migrations/20261221000000_create_core_tables.sql`
   - `supabase/migrations/20261221000100_enable_rls.sql`
   - `supabase/migrations/20261225000000_search_functions.sql`

2. In Google Cloud Console, keep the OAuth web client redirect URI as:

   ```text
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   Paste the client ID and secret only into **Supabase → Authentication → Providers → Google**.

3. Configure the OAuth consent screen. Add test accounts while in Testing; publish the app before public launch. Google may show an "unverified app" warning until verification is complete.

4. In **Supabase → Authentication → URL Configuration**, set the **Site URL** to your deployed dashboard, for example `https://fixrecall.vercel.app`, and add redirect URLs:

   - `https://<your-vercel-domain>/auth/callback`
   - `http://localhost:3000/auth/callback` for local dashboard development
   - `https://<extension-id>.chromiumapp.org/auth/callback` for each extension ID you test or publish

   The unpacked extension ID appears at `chrome://extensions`. The Chrome Web Store assigns the permanent ID after the first successful upload. The extension displays the exact callback URL in its error message if a redirect URL is missing.

## 2. Deploy the dashboard/API to Vercel

1. Push `main` to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Use branch `main`, set **Root Directory** to `apps/web`, and choose the **Next.js** framework preset. Keep the default install command, use `npm run build`, and select Node.js 22.x.
4. Add environment variables for Production (and Preview if needed):

   | Variable                               | Value                                        |
   | -------------------------------------- | -------------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`             | `https://<project-ref>.supabase.co`          |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key                |
   | `GEMINI_API_KEY`                       | Server-only Gemini API key                   |
   | `SUPABASE_SECRET_KEY`                  | Server-only Supabase secret key              |
   | `NEXT_PUBLIC_SUPPORT_EMAIL`            | Monitored support/privacy inbox              |
   | `GEMINI_EMBEDDING_MODEL`               | Optional; defaults to `gemini-embedding-001` |

   `SUPABASE_SECRET_KEY` is used only by `DELETE /api/account`. `EVAL_EMAIL`, `EVAL_PASSWORD`, and `EVAL_ACCESS_TOKEN` are not needed in production.

5. Deploy and verify:

   - `GET https://<your-domain>/api/health` returns `{ "status": "ok", ... }`
   - `https://<your-domain>/login` renders the login page
   - `https://<your-domain>/privacy` renders the policy with the real support email

CORS is handled by the API for any `chrome-extension://<id>` origin, so no extra allow-list is needed for the extension. Dashboard requests are same-origin.

## 3. GitHub Actions

In **GitHub → Settings → Secrets and variables → Actions**:

**Secrets** for CI and keep-alive:

- `E2E_EMAIL` — dedicated test user's email
- `E2E_PASSWORD` — dedicated test user's password
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `GEMINI_API_KEY`

**Variable** for the weekly keep-alive workflow:

- `FIXRECALL_API_URL` — deployed origin, e.g. `https://fixrecall.vercel.app` (no trailing slash)

Without `FIXRECALL_API_URL`, the keep-alive workflow falls back to direct Supabase probes using the Supabase secrets.

## 4. Build the release extension

Create `apps/extension/.env.local` with production values:

```dotenv
WXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
WXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-or-anon-key>
WXT_PUBLIC_API_BASE_URL=https://<your-domain>
```

`apps/extension/wxt.config.ts` derives `host_permissions` from these URLs. The release manifest should contain only your Supabase project origin and deployed API origin.

```bash
npm ci
npm run build
Get-Content apps/extension/.output/chrome-mv3/manifest.json
npm run zip
```

`npm run zip` writes `apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` (version from `apps/extension/package.json`) with `manifest.json` at the zip root. Bump the extension version for each release.

## 5. Smoke test the release build

Test in a clean Chrome/Edge profile before uploading or sharing:

1. Load `apps/extension/.output/chrome-mv3` unpacked.
2. Sign in with Google using an account allowed by Supabase redirect URLs.
3. Highlight text on a page, right-click, choose **Save to FixRecall**, and save a fix.
4. Search for the fix by meaning and use **Copy** and **Open source** on a result.
5. Open `https://<your-domain>/dashboard`, confirm the fix appears, and test edit, delete, export, and dark mode.
6. Open `https://<your-domain>/privacy` without signing in.
7. Sign out in the side panel and confirm the login screen returns.

## 6. Chrome Web Store submission

1. Create or verify a Chrome Web Store developer account and pay the one-time registration fee at <https://chrome.google.com/webstore/devconsole>.
2. Upload the release zip from step 4.
3. Use the deployed privacy policy URL (`https://<your-domain>/privacy`) in the store listing and privacy practices form.
4. Prepare screenshots and a short demo video showing save, meaning search, and dark mode.
5. Explain each permission from the built manifest, for example: `sidePanel` opens the FixRecall panel, `contextMenus` adds **Save to FixRecall**, `identity` runs Google sign-in, `storage` keeps the session, `activeTab` / `scripting` capture selected page text, and `clipboardWrite` copies a solution.
6. Submit for review. Review can take hours to several days; address reviewer emails promptly.

## Post-deploy checklist

- [ ] Migrations applied and Supabase redirect URLs include the deployed dashboard and extension callbacks
- [ ] Google OAuth consent screen published
- [ ] Vercel deployment healthy at `/api/health`, `/login`, and `/privacy`
- [ ] `NEXT_PUBLIC_SUPPORT_EMAIL` set to a real inbox
- [ ] GitHub Actions secrets and `FIXRECALL_API_URL` configured; CI and keep-alive workflows pass
- [ ] Release extension built against the deployed HTTPS API and manifest checked
- [ ] Release zip smoke-tested in a clean browser profile
