# 60-second FixRecall demo video script

Goal: a 60-second screen recording that shows the single purpose clearly - save an
error fix you find, find it again by meaning, manage it on the dashboard - and
mentions privacy/launch honestly. You record the screen and optionally narrate.

## Recording setup

- Use a clean Chrome/Edge window at 1280x720 or 1920x1080, zoom 100-110%, and the
  review extension loaded unpacked with the dedicated test account (masked demo
  data, no personal email/bookmarks).
- Prepare a local demo page with a realistic error (for example a short HTML page
  showing a "CORS policy blocked" message) so highlighting is reliable.
- Keep the side panel open next to the page; close DevTools, notifications, and any
  other tabs with private data.
- Make sure the backend is running (or use the deployed URL) and a fix searchable
  by "browser refuses my API call with login" exists.
- Record at least 2 takes; keep the final cut exactly 60 seconds (or 55-60s).
- Export MP4 (H.264/AAC), 1080p preferred. Upload to YouTube (Unlisted or Public)
  and paste the link into the store listing; keep the file in case the dashboard
  accepts a direct upload.

## Storyboard (60 seconds)

| Time      | Visual / action                                                                                                                                              | On-screen caption                                           | Voiceover (optional, ~135 words total)                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00-0:04 | FixRecall side panel opens beside a code/docs page. Quick title card "FixRecall" over the header.                                                            | **FixRecall** - Remember every fix. Find it by meaning.     | "Every developer has solved the same error twice. FixRecall remembers the fix."                                                                                      |
| 0:04-0:12 | On the demo page, highlight the CORS error text, right-click, choose **Save to FixRecall**. Side panel opens with selection, title, and URL prefilled.       | **Right-click -> Save to FixRecall**                        | "Highlight an error, right-click, and choose Save to FixRecall. The error and source page are already filled in."                                                    |
| 0:12-0:20 | Type the solution, a note, and tags; click **Save fix**. The new card appears at the top of Saved fixes.                                                     | **Error + solution + tags, synced to your account**         | "Add what actually fixed it, plus tags. It syncs to your Google account, so it is there on every device."                                                            |
| 0:20-0:32 | Click the search box and type `browser refuses my API call with login`. Results appear; point at highlighted snippet and source metadata.                    | **Search by meaning, not exact words**                      | "Later, describe the problem in your own words. Hybrid search combines embeddings with exact-word matching to surface the right fix, even when the wording differs." |
| 0:32-0:39 | Hover/click a result; press **Copy** (toast "Copied"), then **Open source**. Show keyboard arrow navigation briefly.                                         | **Copy the fix or reopen the source**                       | "Copy the solution with one click, or jump back to the page where you found it. Keyboard navigation works too."                                                      |
| 0:39-0:47 | Cut to the dashboard `/dashboard`: the same fix is listed; filter by tag; open the edit form; show dark-mode toggle.                                         | **Dashboard: edit, filter, dark mode**                      | "On the web dashboard, filter by tag or domain, edit fixes, and switch to dark mode."                                                                                |
| 0:47-0:54 | Cut to Settings: point at **Download JSON** and the delete-account field; brief cut to `/privacy` page hero.                                                 | **Export or delete your data - privacy policy at /privacy** | "Export everything as JSON, or delete your account and data. The privacy policy explains exactly what is stored and what goes to Gemini."                            |
| 0:54-1:00 | End card: FixRecall logo, "Save fixes. Find them by meaning.", "Chrome side panel - free", link/QR to listing, small text "Review build - feedback welcome". | **Try FixRecall - feedback welcome**                        | "FixRecall is in review on the Chrome Web Store. Try the build and tell me what to improve."                                                                         |

Total voiceover is about 130 words, comfortably under 60 seconds at a relaxed pace.
If you prefer no voiceover, keep the captions and add a quiet background track.

## Shot list checklist

- [ ] 0:00 side panel visible, clean UI, no personal email (use masked demo account)
- [ ] 0:04 selection + right-click menu visible with "Save to FixRecall"
- [ ] 0:08 prefilled form readable (title, error, source URL)
- [ ] 0:12 solution + tags typed; Save button clicked; new card visible
- [ ] 0:20 query typed; results appear; highlighted snippet visible (wait for search)
- [ ] 0:32 Copy toast and Open source action shown
- [ ] 0:39 dashboard with same fix, tag filter, edit form, dark mode visible
- [ ] 0:47 Settings export + delete guard, `/privacy` page heading
- [ ] 0:54 end card with listing/contact info and feedback call to action
- [ ] No secrets, keys, real email addresses, or unrelated tabs visible

## Editing tips

- Cut dead time while Gemini returns search results; keep the typing and result
  appearance if it is under ~2 seconds, otherwise trim with a quick dissolve.
- Add 2-4 word captions at the bottom for silent autoplay viewers.
- Keep the ending readable for at least 4 seconds.
- Save the project file and final MP4 outside the repository (or in an ignored
  folder) so large video files are not committed.
