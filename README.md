# FixRecall

A Chrome extension that remembers the fixes you find and helps you find them again by meaning.

> **Current status: Phase 1 complete (extension skeleton, local save).**  
> Fixes are stored in Chrome local storage only. Login, cloud sync, and search arrive in later phases.

## What works right now

- Highlight text on any page, right-click it, and choose **Save to FixRecall**.
- The side panel opens with the selected text, page title, and source URL prefilled.
- Add a solution, note, and tags, then save the fix locally.
- Saved fixes appear in the side panel and stay there after restarting Chrome.
- Clicking the FixRecall toolbar icon also opens the side panel for manual entries.
- No account, backend, or API keys are needed for Phase 1.

## Project structure (frontend branch)

```text
.
├── apps/
│   └── extension/
│       ├── entrypoints/
│       │   ├── background.ts          # context menu + side panel opening
│       │   └── sidepanel/             # React side panel UI
│       ├── components/                # shared UI icons
│       ├── lib/                       # local storage, form, domain helpers
│       ├── public/icon/               # extension icons
│       └── wxt.config.ts              # Manifest V3 config
├── packages/
│   └── shared/                        # shared Zod schemas (fix, search result)
├── eslint.config.js
├── tsconfig.base.json
└── package.json                       # npm workspaces + scripts
```

The extension uses **WXT** (Manifest V3), **React**, **TypeScript**, **Tailwind CSS**, and **Zod**.

## Setup

Requirements: Node.js 22+ and Chrome.

```bash
npm install
npm run build
```

Load the built extension in Chrome:

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select `apps/extension/.output/chrome-mv3`.

For live development, run `npm run dev` and load the generated development build when WXT prompts you.

## Try Phase 1

1. Open any page and highlight some text.
2. Right-click the selection and choose **Save to FixRecall**.
3. In the side panel, add a solution (and optionally a note and tags), then click **Save fix**.
4. Close and reopen Chrome, open the side panel from the toolbar icon, and confirm the fix is still listed.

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

`packages/shared` defines the Zod schemas both the extension and future backend will import:

- `fixDraftSchema` — the fields a user enters for a fix
- `fixSchema` — a saved fix with `id`, `createdAt`, and `updatedAt`
- `searchResultSchema` — the shape of a future search result

Keeping these in one package prevents the extension and backend from drifting apart.

## Next phase

Phase 2 adds Supabase database migrations, Row Level Security, Google sign-in, and token verification.
