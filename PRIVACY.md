# FixRecall Privacy Policy

Last updated: December 28, 2026

This is the source text for the public policy served at `/privacy` by the FixRecall
dashboard (`apps/web/app/privacy/page.tsx`). Keep the two in sync when the data
practices change. Replace the placeholder contact address before submitting to the
Chrome Web Store by setting `NEXT_PUBLIC_SUPPORT_EMAIL`.

## Overview

FixRecall is a Chrome extension and web dashboard that help you save fixes you find
while working on the web and find them again later. This policy explains what
information FixRecall processes, why we process it, where it is stored, and how you
can export or delete it.

## Information we collect

- **Account information.** When you sign in with Google, Supabase Auth shares your
  email address and a unique account ID with FixRecall. We do not receive or store
  your Google password. Sign-in uses Google OAuth through Supabase Auth.
- **Fixes you save.** The title, error text, solution, note, tags, source URL,
  source domain, and timestamps you enter or capture in the extension. We also store
  a generated numerical embedding (a list of numbers representing the meaning of
  the text).
- **Search activity.** The text of searches you run in the side panel, the IDs of
  the results shown, and the result you clicked (if any). This is used to evaluate
  and improve search quality.
- **Local browser data.** The extension stores your Supabase session, a pending
  right-click capture, and your theme choice in Chrome storage for the extension.
  The dashboard stores a Supabase session cookie and your theme choice in local
  storage. The extension only reads page text that you select and the page
  title/URL when you choose "Save to FixRecall".
- **Service logs.** Our database and hosting providers (Supabase and, when
  deployed, Vercel) may process standard technical data such as IP address, browser
  metadata, and request timestamps to operate and secure the service.

FixRecall does not use advertising trackers, analytics scripts, or sell your data.

## How we use information

- To sign you in and keep your session active on the extension and dashboard.
- To save, sync, list, edit, delete, search, and export your fixes.
- To generate embeddings so fixes can be found by meaning.
- To record search clicks and measure search quality.
- To rate-limit and secure API requests and prevent abuse.
- To delete your account and all associated data when you ask us to.

## Google Gemini and embeddings

FixRecall uses Google's Gemini API (the `gemini-embedding-001` embedding model) to
turn fix text and search queries into numerical vectors. When you save, edit, or
search for a fix, the relevant title, error, solution, note, or search query is
sent from our server to Google's Gemini API for that purpose. The Gemini API key is
kept only on our server and is never included in the extension.

FixRecall uses the free tier of the Gemini API. Under Google's terms for that tier,
the content sent to the API may be used by Google to improve its products and
models. Please do not save passwords, API keys, access tokens, or other sensitive
secrets in your fixes or search queries.

## Storage and security

Your account data, fixes, embeddings, and search events are stored in a Supabase
PostgreSQL database. Row Level Security policies tie every row to your account, and
our API verifies your Supabase access token on every request before reading or
writing data. Only the account-deletion endpoint uses a server-side admin key so it
can remove your Supabase Auth account. Data is transmitted over HTTPS.

## Sharing

We do not sell your personal information. We share data only with service providers
that help run FixRecall:

- **Supabase** for authentication, database storage, and vector search.
- **Google** for Google sign-in and Gemini embeddings.
- **Vercel** for hosting the dashboard and API when deployed.

We may also disclose information if required by law or to protect the service and
its users.

## Retention and deletion

We keep your account information, fixes, embeddings, and search events until you
delete your account. You can delete your account from the dashboard's Settings page
by typing **DELETE** to confirm. Deleting your account permanently removes your
Supabase Auth account and cascades to your fixes and search events. You can download
a JSON export of all your fixes first from the same page.

Browser-local data remains in Chrome until you sign out, clear extension data, or
uninstall the extension. Signing out removes the session from extension storage.
Uninstalling the extension removes its stored data from that browser.

## Your choices and rights

- Export all of your saved fixes as a JSON file from Settings.
- Delete individual fixes in the dashboard, or delete your whole account.
- Sign out of the extension or dashboard at any time.
- Contact us at the support email shown on the `/privacy` page with questions or
  requests about your data.

## Children's privacy

FixRecall is intended for developers and is not directed to children under 13. We do
not knowingly collect personal information from children.

## Changes to this policy

We may update this policy as the service changes. When we do, we will update the
"Last updated" date on this page. Material changes will be noted on this page before
they take effect.

## Contact

Questions about this policy or your data? Email the support address configured in
`NEXT_PUBLIC_SUPPORT_EMAIL` (defaults to `support@example.com` until replaced before
launch).
