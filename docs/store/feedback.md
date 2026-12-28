# Tester feedback form

Copy these questions into a GitHub issue, Google Form, or message. Keep responses
short; encourage honest ratings.

## Quick rating (1-5, 5 = best)

1. How easy was it to install and sign in?
2. How easy was it to save a fix from a page?
3. How well did search find the fix when you described it in your own words?
4. How useful would FixRecall be in your real debugging workflow?
5. How clear and trustworthy did the privacy policy and permissions feel?
6. How likely are you to recommend FixRecall to another developer? (0-10)

## Short answers

1. What were you trying to do when it felt slow, confusing, or broken?
2. What did you like most?
3. What is the one thing that would stop you from using it regularly?
4. Did any search fail to find a fix you knew you had saved? What did you type,
   and what was the fix about?
5. Did you try the dashboard, export, dark mode, or right-click capture? Did any of
   them surprise you?
6. Did any permission or privacy wording worry you?
7. What browser and operating system did you use (e.g. Chrome 130 on Windows 11)?
8. Any other comments or bugs?

## Bug report template

```markdown
**What happened**
...

**What you expected**
...

**Steps to reproduce** 1. 2. 3.

**Browser / OS**
Chrome version / Edge version, OS

**Screenshot or console error**
(Attach a screenshot with email/avatar masked if possible. Do not include tokens,
API keys, passwords, or private fix contents.)
```

## Triage guide (for the maintainer)

- **Blocker:** sign-in impossible, data loss, crash, privacy leak, delete-account
  failure, extension fails to load. Fix before store submission or follow-up release.
- **High:** right-click prefill broken, save/search fails for common flows, dark
  mode unreadable, results not clickable/copyable. Fix before broad sharing.
- **Medium:** wording confusion, empty state clarity, slow search under free-tier
  limits, missing tag/domain filter behavior, layout glitches.
- **Low / post-launch:** feature requests (history, teams, more languages, browser
  support). Record in the post-launch backlog; do not let Phase 7 scope creep.

Record each response in a simple table (date, tester, rating, top issue, action) so
the "real feedback collected" Phase 7 goal has evidence.
