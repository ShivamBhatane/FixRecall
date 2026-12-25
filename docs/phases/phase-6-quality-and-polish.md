# Phase 6 — Quality and Polish (Extension)

See [PHASE_6.md](../../PHASE_6.md) for the full layman and technical write-up, CI
configuration, and verification checklist.

## Summary

- **Unit tests:** 8 Vitest files / 60 tests cover the API client and error mapping,
  OAuth callback parsing and friendly errors, form validation and capture prefill,
  domain/date helpers, search helpers (normalization, copy text, active-result
  movement), highlighted matches, pending-capture storage, and theme resolution and
  persistence. Shared Zod schema tests add 20 more.
- **Backend-branch tests:** API route tests, the protected-route security matrix,
  handler/service/ranking/snippet tests, the RLS isolation SQL proof, and Playwright
  dashboard specs live on `backend` and run through the same CI workflow there.
- **Dark mode:** class-based via Tailwind v4
  `@custom-variant dark (&:where(.dark, .dark *));`, saved in the side panel's
  `localStorage` (`fixrecall-theme`), OS-preference fallback, and `initTheme()` in
  `main.tsx` before first render so the panel never flashes light. Slate/indigo/violet
  palette with a sun/moon header toggle.
- **UI cleanup:** clearer two-step empty state for no saved fixes, actionable
  no-results wording, consistent cards/borders/primary actions, stale "Phase 5"
  footer label removed.
- **Accessibility basics:** skip link to `<main id="main-content">`, labeled inputs
  with `aria-invalid` + `aria-describedby`, live status/alert regions, `aria-busy` on
  async buttons, accessible names on icon controls, `aria-current` on the active
  search result, visible focus rings, disabled states, and reduced-motion support.
- **CI:** `.github/workflows/ci.yml` runs formatting, lint, type-check, unit tests,
  and the WXT production build on pushes/PRs to `main`, `backend`, and `frontend`;
  Playwright steps run only where `playwright.config.ts` exists (backend branch).
- **Keep-alive:** `.github/workflows/keep-alive.yml` runs Mondays at 06:00 UTC (plus
  manual dispatch), calling `FIXRECALL_API_URL/api/health` when configured, falling
  back to direct Supabase probes, and exiting cleanly with a notice when unconfigured.
- **Screenshots and docs:** `README.md` now has an extension-focused Mermaid
  architecture diagram, screenshots of login/save/fixes/dark mode
  (`docs/screenshots/extension-*.png`), setup, testing, and workflow notes.
- **Done when:** CI is green on every PR, README has the architecture diagram and
  screenshots, and the extension polish is verified.

## Verified locally

- `npm run format:check`, `npm run lint`, `npm run typecheck` — pass
- `npm run test` — 60 extension + 20 shared tests pass
- `npm run build` — pass
- Production side panel loaded in Chromium via Playwright — login renders, session
  loads cloud fixes, dark theme persists across reload, no page errors
