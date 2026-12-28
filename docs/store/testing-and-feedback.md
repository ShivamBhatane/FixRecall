# Share the review build and collect feedback

Use this guide when sending the unpacked extension to 10-20 developers for review
before or while the Chrome Web Store submission is in review.

## Build and locate the zip

From the repository root on the `frontend` branch:

```bash
npm install
npm run build
npm run zip
```

`npm run zip` writes
`apps/extension/.output/fixrecallextension-0.1.0-chrome.zip` (WXT's fixed name for
this package/version; bump `apps/extension/package.json` for a new release). The zip
has `manifest.json` at its root. It can be uploaded to the Chrome Web Store as-is,
or unzipped and loaded unpacked for review.

### Choose the right build for reviewers

- **Local review build** (`WXT_PUBLIC_API_BASE_URL=http://localhost:3000`): the
  reviewer must run the FixRecall backend locally and sign in with a Google account
  added to Supabase redirect URLs. Only share this with developer friends who can
  run the backend.
- **Deployed review build**: deploy the backend first (see `docs/deployment.md` on
  the `backend` branch), set
  `WXT_PUBLIC_API_BASE_URL=https://<your-domain>` in `apps/extension/.env.local`,
  add both the deployed dashboard callback and the unpacked extension callback to
  Supabase Redirect URLs, then rebuild and zip. This is the build to share with
  friends who just want to test the extension.

Do not include `.env.local`, API keys, or any secrets in the zip. The extension only
contains the public Supabase publishable/anon key and the backend URL.

## Message to send testers

Copy and personalize:

> Hi! I built **FixRecall**, a Chrome side panel that saves error fixes you find
> while debugging and finds them again by meaning. Could you spend 10 minutes
> reviewing this pre-release build?
>
> **Install**
>
> 1. Download and unzip `fixrecall-extension-0.1.0.zip` to a folder.
> 2. Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**,
>    click **Load unpacked**, and select the unzipped folder containing
>    `manifest.json`.
> 3. Pin FixRecall from the extensions menu and click its icon to open the side
>    panel.
>
> **Try** (see the full checklist below)
>
> - Sign in with Google.
> - Highlight some error text on any page, right-click it, and choose **Save to
>   FixRecall**; add a solution and save it.
> - Search for it by describing the problem in your own words; copy a solution and
>   open the source page.
> - Open the dashboard link in Settings or the panel footer, edit/delete a fix, try
>   the JSON export, and toggle dark mode.
>
> **Please don't** save real passwords, API keys, or sensitive secrets, and avoid
> typing `DELETE` in Settings unless you are using a throwaway account.
>
> **Send feedback** using the questions in `docs/store/feedback.md` (or reply with a
> short note / open a GitHub issue). A 2-minute honest reaction is more useful than
> a polished review. Thanks!

## 10-minute review checklist

1. **Install and load.** The extension loads without errors in `chrome://extensions`
   (no red "Errors" button).
2. **Sign in.** Click the toolbar icon, sign in with Google, and confirm the side
   panel shows your email and **Sign out**. If redirect fails, send the exact error
   message and the callback URL it shows.
3. **Right-click capture.** On a page with text, select a phrase, right-click, and
   choose **Save to FixRecall**. Confirm the side panel opens with the selection,
   page title, and URL prefilled.
4. **Save a fix.** Add a title, error, solution, note, and tags. Confirm the fix
   appears at the top of **Saved fixes** and survives closing/reopening the side
   panel.
5. **Meaning search.** Search using a paraphrase rather than exact words. Confirm
   results appear, matching text is highlighted, and **Copy** / **Open source** work
   (and log clicks without an error toast).
6. **Keyboard and accessibility.** Tab through the form and search, use Arrow
   Up/Down, Enter, and Escape in results, and toggle dark mode.
7. **Dashboard.** Open `https://<your-domain>/dashboard` (or `http://localhost:3000`
   for local builds), confirm the same account's fixes appear, then filter by tag
   and domain, edit a fix, and delete a throwaway fix.
8. **Export and privacy.** Open Settings, download the JSON export, and confirm the
   privacy policy link at `/privacy` opens without signing in.
9. **Error states.** Stop the backend (or disconnect network) and confirm the panel
   shows a readable error with **Retry**, not a blank screen.
10. **Fresh profile.** If possible, repeat sign-in/save/search in a second Chrome
    profile to verify cloud sync.

## Optional: test the dashboard/account lifecycle (test account only)

Use a throwaway Google account added as a Supabase redirect/test user:

1. Save at least one fix.
2. Export JSON from Settings and verify the file contains the fixes.
3. Delete a single fix and confirm it disappears after reload.
4. Type `DELETE` in Settings to delete the account, confirm the deleted notice on
   `/login`, and confirm the extension can no longer load data for the old session.

## Where to send feedback

- Reply directly to the person who shared the build, or
- Open a GitHub issue using the feedback template, or
- Fill out the questions in [feedback.md](feedback.md).

Ask testers **not** to paste their Google email, Google tokens, Gemini keys, or
sensitive fix contents into public issues. Screenshots should mask email/avatar
first.

## Known limitations to mention

- Desktop Chrome/Edge with Side Panel API only (no Firefox/Safari, no mobile).
- Needs an internet connection for sign-in, embeddings, save, and search.
- Free-tier Gemini can be rate-limited or slow during peak times; Retry usually
  succeeds.
- English UI; search works with English fixtures and error codes.
- Old local-only fixes saved before the cloud version are hidden by design.
- No team sharing, automatic history recording, or payments; single-user account
  only.
- Search quality is evaluated on a 30-fixture set (hybrid 100%, keyword-only 60%),
  not every possible phrasing.
