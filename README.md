# FixRecall

A Chrome extension that remembers the fixes you find and helps you find them again by meaning.

> **Current status: Phase 2 complete (database + login).**  
> The extension has a Google sign-in screen powered by Supabase Auth. Saved fixes are still
> stored locally in Chrome until cloud sync is added in Phase 3. The database migrations,
> dashboard login, and API token verification live on the `backend` branch.

## What works right now

- Google sign-in inside the side panel using `chrome.identity.launchWebAuthFlow` and
  Supabase Auth PKCE.
- Session persisted in `chrome.storage.local`, so you stay signed in across side panel
  reopens and browser restarts.
- Your signed-in email is shown in the side panel, with a **Sign out** button.
- All Phase 1 local save features remain after sign-in:
  - highlight text, right-click → **Save to FixRecall**
  - side panel prefilled with the selection, page title, and URL
  - save fixes locally with solution, note, and tags
  - saved fixes persist after restarting Chrome
- Friendly validation, loading, cancellation, and configuration error messages.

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
│       │   ├── auth.ts                # Chrome Identity + Supabase OAuth flow
│       │   ├── oauth.ts               # callback parsing + friendly errors
│       │   ├── supabase.ts            # Supabase client with chrome.storage adapter
│       │   ├── domain.ts
│       │   ├── form.ts
│       │   └── storage.ts
│       ├── public/icon/
│       ├── .env.example
│       └── wxt.config.ts
├── packages/
│   └── shared/                        # shared Zod schemas
├── docs/phases/                       # Phase 1 and Phase 2 write-ups
├── eslint.config.js
├── tsconfig.base.json
└── package.json
```

The extension uses **WXT** (Manifest V3), **React**, **TypeScript**, **Tailwind CSS**,
**Zod**, and **Supabase JS**.

## Setup

Requirements: Node.js 22+ and Chrome.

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
```

Only the **public** publishable/anon key belongs here. Never put a service-role/secret key
in the extension or commit `.env.local`.

### 3. Build and load

```bash
npm run build
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select `apps/extension/.output/chrome-mv3`.

For live development, run `npm run dev`.

## Try Phase 2

1. Open the side panel by clicking the FixRecall toolbar icon.
2. Click **Continue with Google** and finish Google sign-in in the Chrome window.
3. Confirm your email appears in the side panel.
4. Save a fix and confirm it still appears after reloading the side panel or restarting the
   browser.
5. Click **Sign out** and confirm the login screen returns.

If sign-in fails with a redirect error, copy the extension callback URL printed in the error
message and add it to Supabase Redirect URLs, then try again.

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
- `fixSchema` — a saved fix with `id`, `createdAt`, `updatedAt`
- `searchResultSchema` — a future search result

## Phase write-ups

- [Phase 1 — Extension skeleton](docs/phases/phase-1-extension-skeleton.md)
- [Phase 2 — Database and login](docs/phases/phase-2-database-and-login.md)

## Next phase

Phase 3 adds the cloud fixes API (`POST/GET/PATCH/DELETE /api/fixes`), Gemini embeddings,
and replaces local storage with cloud sync.
