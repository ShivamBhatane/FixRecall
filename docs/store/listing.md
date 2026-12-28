# Chrome Web Store listing

Copy-ready listing fields for FixRecall version 0.1.0. Replace
`support@example.com` and `<your-domain>` with the real support inbox and deployed
dashboard URL before submitting.

## Basic fields

| Field                                  | Value                                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Item name                              | `FixRecall`                                                                                          |
| Short description (max 132 characters) | `Save fixes you find while debugging and find them again later by meaning from a Chrome side panel.` |
| Category                               | `Developer Tools`                                                                                    |
| Language                               | `English`                                                                                            |
| Version                                | `0.1.0`                                                                                              |
| Visibility                             | Public (or Unlisted while reviewing with friends)                                                    |
| Website / homepage                     | `https://<your-domain>`                                                                              |
| Privacy policy URL                     | `https://<your-domain>/privacy`                                                                      |
| Support / contact                      | `support@example.com` (replace with monitored inbox)                                                 |

Short description length: 104 characters.

## Detailed description

FixRecall is a Chrome side panel for developers who solve the same errors more than
once. Save the error, the fix that worked, a short note, tags, and the source page
while you are still on the page. Later, describe the problem in your own words and
find the fix by meaning, not just exact keywords.

**Save a fix in seconds**

- Highlight an error message on any page, right-click, and choose **Save to
  FixRecall**. The side panel opens with the selected text and page title/URL
  prefilled.
- Add the solution, a note, and comma-separated tags.
- Fixes sync to your Google account through the FixRecall backend and appear in
  every browser profile where you sign in.

**Find fixes by meaning**

- Search from the top of the side panel. Results appear after a short pause.
- Hybrid search combines Gemini embeddings with exact-word and error-code matching,
  so "browser refuses my API call with login" can find a saved CORS or auth fix.
- Matching words are highlighted, with tags and source metadata on each result.
- Copy the full solution with one click or from the keyboard, or open the source
  page again. Keyboard navigation supports Arrow Up/Down, Enter, and Escape.

**Manage your fixes on the web**

- Open the FixRecall dashboard (`https://<your-domain>/dashboard`) to filter by tag
  or source domain, edit a fix, delete a fix, and review every saved solution.
- Export all of your fixes as a JSON file from Settings.
- Delete your account and all associated data from Settings.

**Comfortable in any light**

- Light and dark themes follow your system choice on first launch; your toggle
  choice stays saved in the side panel and dashboard.
- Keyboard-friendly controls, visible focus rings, clear empty states, and reduced
  motion support when your system requests it.

**Privacy and data**

- Sign in uses Google OAuth through Supabase Auth. FixRecall never sees your Google
  password.
- Fix text and search queries are sent from our server to Google's Gemini API to
  create numerical embeddings. The Gemini API key stays on the server and is never
  included in the extension.
- FixRecall does not include advertising trackers or analytics scripts, and does not
  sell your data.
- Read the full policy at `https://<your-domain>/privacy`.

**Requirements and notes**

- Desktop Chrome or Microsoft Edge with the Side Panel API (Chrome 114+).
- An internet connection for Google sign-in, saving, syncing, and search.
- Intended for developers. Do not save passwords, API keys, access tokens, or other
  secrets in your fixes or search queries; the free tier of Gemini may use content
  sent to it to improve Google's products.
- Fixes saved with the old local-only Phase 1/2 prototype are intentionally left
  untouched and are not uploaded.

**Support**

Questions or feedback? Email `support@example.com` or open an issue on the project
repository. Please do not include your account email or sensitive fix contents in
public issues.

## Single purpose statement

FixRecall has one purpose: to let developers save error fixes they find while
browsing and find them again later by searching their saved fixes by meaning. The
side panel, dashboard, search, and account features all directly serve that purpose.

## Permission justification summary

See [permissions.md](permissions.md) for the full per-permission text to paste into
the developer dashboard.

## Store assets

Upload these files from the `frontend` branch in this order (the order sets the
listing carousel order):

1. `docs/screenshots/store/01-save-a-fix-1280x800.png` - save form with example
   error, solution, and tags; "Save the error. Remember the fix."
2. `docs/screenshots/store/02-search-by-meaning-1280x800.png` - meaning-based
   search results with highlighted snippets; "Find it by meaning, not exact words."
3. `docs/screenshots/store/03-dark-mode-1280x800.png` - saved fixes in dark mode;
   "Easy on the eyes, day or night."
4. `docs/screenshots/store/promo-small-440x280.png` - 440x280 small promo tile.

Other assets:

- Store icon: use the 128x128 extension icon at
  `apps/extension/public/icon/128.png` if the dashboard requests a separate one.
- Screenshots are captured from the production extension build with the dedicated
  test account and masked email/avatar. Recapture with
  `npm run screenshots:store` (requires the build, env vars, and local backend).
- Regenerate the 1280x800 slides by editing the copy in
  `scripts/capture-store-screenshots.mjs` if the UI or wording changes.

## Release notes for 0.1.0

Initial release: save fixes from the right-click menu, sync fixes to your Google
account, search by meaning from the side panel, manage fixes on the web dashboard,
export data, delete your account, and switch between light and dark mode.

## Submission notes

- Upload the zip built with the deployed backend URL and publishable Supabase key.
- The Chrome Web Store assigns the permanent extension ID after the first upload;
  add `https://<extension-id>.chromiumapp.org/auth/callback` to Supabase Redirect
  URLs and re-test sign-in before review finishes.
- If the reviewer asks about host permissions, quote the exact user actions in
  `permissions.md`: requests go only to the Supabase project origin for sign-in and
  the FixRecall API origin for authenticated fixes/search.
