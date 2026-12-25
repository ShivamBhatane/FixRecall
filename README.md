# FixRecall

A Chrome extension that remembers the fixes you find and helps you find them again by meaning.

> **Current status: Phase 4 complete (meaning-based search).**  
> Saved fixes are sent to the backend's `/api/fixes` API with your Supabase login token,
> stored in Supabase with a 768-dimension Gemini embedding, and loaded again whenever you
> sign in — including in another Chrome profile. Search sends your query to
> `POST /api/search`, which combines exact-word and vector search to find fixes by meaning.
> The database migrations, dashboard login, APIs, and Gemini integration live on the
> `backend` branch.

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
- Clear loading, empty, saving, and error states, including a **Retry** button if loading
  fixes fails.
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
│       │       ├── App.tsx            # auth gate + saved fixes panel
│       │       └── components/
│       │           ├── LoginScreen.tsx
│       │           ├── SaveForm.tsx
│       │           └── FixList.tsx
│       ├── components/Icons.tsx
│       ├── lib/
│       │   ├── api.ts                 # authenticated /api/fixes client + errors
│       │   ├── auth.ts                # Chrome Identity + Supabase OAuth flow
│       │   ├── oauth.ts               # callback parsing + friendly errors
│       │   ├── supabase.ts            # Supabase client with chrome.storage adapter
│       │   ├── domain.ts
│       │   ├── form.ts
│       │   └── storage.ts             # pending right-click captures only
│       ├── public/icon/
│       ├── .env.example
│       └── wxt.config.ts
├── packages/
│   └── shared/                        # shared Zod schemas + API envelopes
├── docs/phases/                       # Phase 1-3 write-ups
├── eslint.config.js
├── tsconfig.base.json
└── package.json
```

The extension uses **WXT** (Manifest V3), **React**, **TypeScript**, **Tailwind CSS**,
**Zod**, and **Supabase JS**.

## Setup

Requirements: Node.js 22+, Chrome, and the `backend` branch running locally on
`http://localhost:3000` with a `GEMINI_API_KEY` in `apps/web/.env.local`.

```bash
npm install
```

### 1. Configure Supabase (shared backend project)

Use the Supabase project set up on the `backend` branch:

1. Run the Phase 2 migrations there (`supabase/migrations/`).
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
- `extractSearchTerms` — shared stop-word-aware term extraction for highlighting and snippets

## Phase write-ups

- [Phase 1 — Extension skeleton](docs/phases/phase-1-extension-skeleton.md)
- [Phase 2 — Database and login](docs/phases/phase-2-database-and-login.md)
- [Phase 3 — Save and list API](docs/phases/phase-3-save-and-list-api.md)
- [Phase 4 — Meaning-based search](docs/phases/phase-4-search.md)

## Next phase

Phase 5 adds the dashboard list with filters, edit/delete, and settings.
