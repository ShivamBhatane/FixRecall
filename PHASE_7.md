# FixRecall Phase 7 - Launch (Frontend)

**What changed:** FixRecall now has its Chrome Web Store launch kit. The extension
manifest derives narrow host permissions from the configured Supabase and API
origins instead of requesting every `*.supabase.co` project. Store-ready 1280x800
screenshots and a 440x280 promo tile are captured from the real production side
panel with the test account masked. Copy-ready store listing text, per-permission
justifications, privacy-practices answers, tester instructions, a feedback form,
and a 60-second demo-video storyboard are in `docs/store/`.

The remaining Phase 7 work is external: deploy the backend (guide on the `backend`
branch), pay the Chrome Web Store fee, submit with these assets, record the demo
video, share the review zip with 10-20 developers, and collect real feedback.

---

## 1. Layman's terms

### Before Phase 7

- Loading the unpacked extension worked, but the manifest asked for access to every
  `*.supabase.co` host, which looks broad to a store reviewer.
- There were only narrow 420px side-panel screenshots; the Chrome Web Store wants
  1280x800 screenshots and a 440x280 promo tile.
- There was no listing copy, no plain-language explanation of each permission, no
  tester guide, and no script for a 60-second demo.

### After Phase 7 (repository side)

#### Store-ready listing package

- `docs/store/listing.md` has the name, 104-character short description, detailed
  description, category, single-purpose statement, release notes, and exact asset
  order.
- `docs/store/permissions.md` explains every requested permission
  (`contextMenus`, `storage`, `activeTab`, `scripting`, `identity`,
  `clipboardWrite`, `sidePanel`, and the two host permissions) in plain language,
  plus the list of permissions FixRecall does not request and the no-remote-code
  answer.
- `docs/store/privacy-practices.md` maps FixRecall's data flows to the Chrome Web
  Store privacy tab, including retention/deletion and the deployed
  `https://<your-domain>/privacy` URL.
- `docs/store/testing-and-feedback.md`, `docs/store/feedback.md`, and a GitHub
  feedback issue template let you share the build and collect real responses.
- `docs/store/demo-video-script.md` is a 60-second, second-by-second storyboard with
  captions, optional voiceover, shot checklist, and recording tips.

#### Store visuals from the real extension

- `docs/screenshots/store/01-save-a-fix-1280x800.png` - save form prefilled with a
  realistic CORS example and the tagline "Save the error. Remember the fix."
- `docs/screenshots/store/02-search-by-meaning-1280x800.png` - meaning-based search
  results with highlighted snippets.
- `docs/screenshots/store/03-dark-mode-1280x800.png` - saved fixes in the dark
  slate/indigo palette.
- `docs/screenshots/store/promo-small-440x280.png` - 440x280 promotional tile.
- `npm run screenshots:store` regenerates them from the production build with a
  dedicated test account; email and avatar are masked before capture.

#### Narrower permissions and a shareable zip

- `apps/extension/wxt.config.ts` reads `WXT_PUBLIC_SUPABASE_URL` and
  `WXT_PUBLIC_API_BASE_URL` and emits exact origins in `host_permissions`, e.g.
  `https://<project-ref>.supabase.co/*` and `https://<your-domain>/*` for a release
  build, or `http://localhost:3000/*` for local review builds. If env vars are
  missing it falls back to the old broader entries so local development still works.
- `npm run zip` builds the store/review zip at
  `apps/extension/.output/fixrecallextension-0.1.0-chrome.zip`. Testers unzip it and
  use **Load unpacked**.
- The `.env.example` and README now explain that deployment only requires updating
  the API URL env var; no manual manifest edit is needed.

### Simple analogy

Phase 6 made the shop clean and safe. Phase 7 puts together the **storefront sign**
(listing copy), the **product photos** (1280x800 screenshots and promo tile), the
**licence explanation at the counter** (permission justifications), and the **review
pack** for friends. You still hand the paperwork to the Chrome Web Store clerk and
invite the first customers.

---

## 2. Technical explanation

### Components touched (frontend branch)

| Layer       | Component                                                                                             | Responsibility                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Manifest    | `apps/extension/wxt.config.ts`, `apps/extension/.env.example`                                         | Derive exact Supabase/API origins for `host_permissions` from env, keep `sidePanel` automatically |
| Store docs  | `docs/store/listing.md`, `permissions.md`, `privacy-practices.md`                                     | Listing fields, permission justifications, privacy tab answers, remote-code/data-use disclosures  |
| Tester kit  | `docs/store/testing-and-feedback.md`, `docs/store/feedback.md`, `.github/ISSUE_TEMPLATE/feedback.yml` | Install steps, 10-minute checklist, rating/questions, bug template, triage guidance               |
| Demo        | `docs/store/demo-video-script.md`                                                                     | 60-second storyboard, captions, voiceover, shot checklist                                         |
| Screenshots | `scripts/capture-store-screenshots.mjs`, `docs/screenshots/store/*.png`                               | Playwright capture of production side panel, composited 1280x800 slides and 440x280 promo tile    |
| Packaging   | root `package.json`, `apps/extension/package.json`                                                    | `screenshots:store` script, `@playwright/test` dev dependency, `zip` through WXT                  |
| Docs        | `README.md`, `PHASE_7.md`, `docs/phases/phase-7-launch.md`                                            | Status, launch steps, links, verification                                                         |

Backend-only Phase 7 pieces live on `backend`: public `/privacy` page, policy text
`PRIVACY.md`, `NEXT_PUBLIC_SUPPORT_EMAIL`, privacy tests/Playwright spec,
`docs/deployment.md`, and refreshed dashboard/privacy screenshots.

### Host permission derivation

`wxt.config.ts` parses `.env`/`.env.local` before WXT's own env load because the
manifest is resolved from the config file. For each URL it validates protocol
`http:`/`https:` and uses `origin/*`, falling back to
`https://*.supabase.co/*` (Supabase) or `http://localhost:3000/*` (API) when unset
or invalid. Verified production build manifest with current local env:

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
The store build should be produced with the deployed env values, then inspected
before upload.

### Store screenshot capture pipeline

`scripts/capture-store-screenshots.mjs` (root, run via `npm run screenshots:store`):

1. Signs in the dedicated test user via Supabase password grant.
2. Launches Edge (`msedge` by default on Windows because branded Chrome ignores
   `--load-extension`) with the production `.output/chrome-mv3` build loaded.
3. Seeds the Supabase session in `chrome.storage.local`, fills the save form with a
   realistic CORS example, and captures the side panel (masking email and avatar).
4. Searches by meaning, captures results, then enables dark mode, reloads to verify
   persistence, and captures the saved-fixes list.
5. Composes each 420x760 capture into a 1280x800 marketing slide via HTML/CSS in
   Playwright, and renders the 440x280 promo tile with the 128px icon.

Requires `apps/extension/.env.local` and `apps/web/.env.local` (test credentials and
Supabase settings) plus a running backend at `http://localhost:3000` for search.
The screenshots are checked in under `docs/screenshots/store/`; the capture script
is not part of CI (no secrets in core CI).

### Testing and verification

- `npm run format:check`, `npm run lint`, `npm run typecheck` - pass
- `npm run test` - 60 extension + 20 shared Vitest tests pass
- `npm run build` - WXT production build succeeds; manifest inspected
- `npm run screenshots:store` - generated three 1280x800 PNGs and one 440x280 PNG
- `npm run zip` - created
  `apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` with `manifest.json`
  at the zip root (upload-ready and unpack-ready)
- Production side panel loaded in Edge via Playwright with no page errors
- GitHub Actions CI on `frontend` updated by this commit still runs format, lint,
  type-check, tests, and build

---

## 3. What is still left (external launch checklist)

1. Deploy the backend using `docs/deployment.md` on the `backend` branch (free
   Vercel URL is enough) and set a real `NEXT_PUBLIC_SUPPORT_EMAIL`.
2. Add the deployed dashboard callback and extension callback URLs in Supabase
   Auth settings; publish the Google OAuth consent screen.
3. Rebuild the release extension with `WXT_PUBLIC_API_BASE_URL=https://<your-domain>`,
   verify the manifest hosts only the deployed API + Supabase project, and run
   `npm run zip`.
4. Create/verify the Chrome Web Store developer account, pay the one-time $5 fee,
   upload the release zip, and paste the listing copy, screenshots, promo tile,
   permission justifications, privacy-practices answers, privacy policy URL, and
   demo video URL.
5. Submit for review; record the 60-second demo video from
   `docs/store/demo-video-script.md`.
6. Share the review build zip and `docs/store/testing-and-feedback.md` with 10-20
   developers; collect responses with `docs/store/feedback.md` or the feedback issue
   template.
7. After approval, install from the store in a clean profile and smoke-test login
   -> save -> search -> dashboard.
8. Merge `frontend` and `backend` into `main` and deploy the combined project.

Done when the extension is live (or in review), the demo video exists, and real
feedback has been collected.
