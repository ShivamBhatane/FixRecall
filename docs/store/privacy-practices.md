# Chrome Web Store privacy practices answers

Use this checklist in the **Privacy practices** tab of the Chrome Web Store
developer dashboard. Choose the checkboxes that match the actual categories shown
in the dashboard; the explanations below match what FixRecall really does.

## Single purpose

Use the single-purpose statement from [listing.md](listing.md) or
[permissions.md](permissions.md). Short version:

> FixRecall saves error fixes developers find while browsing and lets them find
> those fixes again later by searching by meaning from a Chrome side panel.

## Permission justifications

Paste the per-permission text from [permissions.md](permissions.md) into each
permission justification field. Use the exact release manifest hosts:

- `contextMenus`
- `storage`
- `activeTab`
- `scripting`
- `identity`
- `clipboardWrite`
- `sidePanel`
- host permission for your Supabase project origin
- host permission for your deployed FixRecall API origin

If the fields are optional for permissions the dashboard does not list separately,
put the full table in the "Permission justification" text area.

## Remote code

- **Are you using remote code?** No.
- All extension code is bundled by WXT at build time. No CDN scripts, no `eval`, no
  downloading executable code. The extension only exchanges JSON with Supabase Auth
  and the FixRecall API.

## Data usage

Check the categories that correspond to the data FixRecall handles, and answer the
three certification statements truthfully based on the policy:

| Chrome Web Store category           | Collected/shared? | What FixRecall does                                                                                                                                                   |
| ----------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personally identifiable information | Yes               | Google account email address and unique user ID through Supabase Auth; shown in the side panel and dashboard.                                                         |
| Authentication information          | Yes               | Supabase session tokens stored locally in `chrome.storage.local` on the extension and Supabase session cookies on the dashboard. No Google password is ever received. |
| User activity                       | Yes               | Search queries, returned result IDs, and clicked result IDs are saved in `search_events` to measure search quality.                                                   |
| Website content                     | Yes               | Only the text you explicitly select and the page title/URL when you choose "Save to FixRecall". No background browsing data.                                          |
| User-generated content              | Yes (if listed)   | The fixes you save: title, error text, solution, note, tags, source URL/domain, timestamps, and embeddings.                                                           |
| Health information                  | No                | Not collected.                                                                                                                                                        |
| Financial and payment information   | No                | Not collected.                                                                                                                                                        |
| Personal communications             | No                | Not collected (no email/chat/message contents).                                                                                                                       |
| Location                            | No                | Not collected.                                                                                                                                                        |
| Web history                         | No                | FixRecall does not request the `history` or `tabs` permissions and does not record browsing history.                                                                  |

Notes for reviewers:

- Search results and saved fixes are tied to the signed-in account in Supabase with
  Row Level Security so one account cannot read another account's rows.
- Content entered into fixes and search queries is sent from the backend server to
  Google's Gemini API (`gemini-embedding-001`) to generate numerical embeddings.
  Free-tier Gemini terms may allow Google to use that content to improve its
  products; this is disclosed in the privacy policy, and users are warned not to
  save secrets.
- Account export and deletion are available in the dashboard Settings page.

## Data retention and deletion

- Account data, fixes, embeddings, and search events are kept until the user
  deletes their account.
- Users can delete individual fixes in the dashboard, export all fixes as JSON from
  Settings, or type `DELETE` in Settings to permanently remove their Supabase Auth
  account and cascading fixes/search events.
- Browser-local data is removed on sign-out (session) or by clearing extension data
  / uninstalling the extension.
- Provide the support email from `NEXT_PUBLIC_SUPPORT_EMAIL` as the contact for
  data requests.

## Privacy policy URL

Use the deployed dashboard's public page:

```text
https://<your-domain>/privacy
```

The page is served without login by `apps/web/app/privacy/page.tsx` (backend/main
branch) and mirrors `PRIVACY.md`. Confirm in an incognito window that it loads and
shows the real support email, not `support@example.com`, before submitting.

## Certification

FixRecall's data use complies with the Chrome Web Store User Data Policy, including
the Limited Use requirements:

- Data is used only to provide or improve FixRecall's single purpose (save, sync,
  search, and manage the user's own fixes).
- Data is not sold or transferred to third parties except as needed to provide the
  service (Supabase, Google Gemini, Vercel hosting) or as required by law.
- Data is not used for advertising, profiling, or creditworthiness.
- The privacy policy explains what is collected, why, and how to delete it.

Re-read the dashboard's certification text at submission time and make sure it
matches this document; if the wording differs, follow the dashboard and update this
file.
