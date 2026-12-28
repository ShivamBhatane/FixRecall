# Chrome Web Store permission justifications

Paste these plain-language explanations into the **Privacy practices** tab of the
Chrome Web Store developer dashboard. Keep them aligned with the final release
manifest (`apps/extension/.output/chrome-mv3/manifest.json`).

## Single purpose

FixRecall has one purpose: to let developers save error fixes they find while
browsing and find them again later by searching their saved fixes by meaning. The
side panel, dashboard, search, and account features all directly serve that purpose.

## Permissions

| Permission       | Justification to paste into the dashboard                                                                                                                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contextMenus`   | Adds a single "Save to FixRecall" item to the right-click menu when you highlight text on a page. Choosing it captures the selected text and opens the side panel with the save form prefilled.                                                    |
| `storage`        | Stores your Supabase sign-in session, a pending right-click capture, and your light/dark theme choice in Chrome's extension storage so the side panel stays signed in and remembers your preferences across reopens.                               |
| `activeTab`      | Grants temporary access to the active tab only after you explicitly click the extension or choose the right-click menu item, so FixRecall can open the side panel for that tab. It does not read tab history or background tabs.                   |
| `scripting`      | Runs one small inline function in the active tab, only after you choose "Save to FixRecall", to read the page title (`document.title`) so the saved fix has a readable source label. FixRecall does not read page body content, forms, or scripts. |
| `identity`       | Launches Chrome's identity flow (`launchWebAuthFlow`) to sign you in with Google using Supabase OAuth with PKCE. FixRecall never sees or stores your Google password, and the Supabase session token is stored in Chrome extension storage.        |
| `clipboardWrite` | Copies the saved solution text when you click the **Copy** button (or use the keyboard) in the side panel. Nothing is written to the clipboard without your explicit copy action.                                                                  |
| `sidePanel`      | Displays the FixRecall interface in Chrome's side panel, which is the main extension surface for saving and searching fixes.                                                                                                                       |

## Host permissions

The build derives these from `WXT_PUBLIC_SUPABASE_URL` and
`WXT_PUBLIC_API_BASE_URL` in `apps/extension/wxt.config.ts`:

| Host permission                                                                    | Justification to paste into the dashboard                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `https://<project-ref>.supabase.co/*`                                              | Used for Google sign-in, token refresh, and sign-out through Supabase Auth. FixRecall only contacts your Supabase project's Auth API, not other Supabase-hosted sites.                                                                                          |
| `https://<your-domain>/*` (local review builds may show `http://localhost:3000/*`) | Used to send authenticated requests to the FixRecall backend API for saving, listing, editing, deleting, searching, and logging search result clicks for your own account. Requests include your Supabase bearer token and only go to the FixRecall API origin. |

Do not submit a manifest with `https://*.supabase.co/*` if the exact project origin
can be used. Building from `apps/extension/.env.local` with
`WXT_PUBLIC_SUPABASE_URL` and `WXT_PUBLIC_API_BASE_URL` set produces exact origins.

## Permissions not requested

FixRecall does **not** request `tabs`, `webRequest`, `cookies`, `history`,
`downloads`, `bookmarks`, `management`, `nativeMessaging`, or `<all_urls>`. It does
not inject content scripts or read pages in the background.

## Remote code

FixRecall does **not** execute remote code. All JavaScript is bundled into the
extension package at build time; the extension does not load scripts from a CDN,
call `eval`, or fetch executable code at runtime. API requests exchange JSON data
with the FixRecall backend only.

## Data usage explanation

FixRecall's use of user data is limited to the single purpose above. Data is sent
only to the FixRecall backend and its service providers (Supabase for auth/database,
Google Gemini for embeddings) to provide saving, syncing, searching, and account
management. FixRecall does not sell data, does not use it for advertising, does not
use it to determine creditworthiness or for lending, and does not transfer it for
unrelated purposes. See `docs/store/privacy-practices.md` for the dashboard
checklist and `PRIVACY.md` on the `backend` branch for the full policy text.
