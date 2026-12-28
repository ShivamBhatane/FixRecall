# Phase 7 - Launch (Backend)

See [PHASE_7.md](../../PHASE_7.md) for the full phase summary, branch split, and
external launch checklist. Extension-facing store assets live on the `frontend`
branch under `docs/store/` and `docs/screenshots/store/`.

## What lives on the backend branch

- **Public privacy policy page** at `/privacy`
  (`apps/web/app/privacy/page.tsx`) with dark mode, skip link, back-to-login link,
  and no sign-in requirement. It links from the login page, dashboard, and settings
  footer.
- **Policy text and contact config** in `PRIVACY.md`
  (`apps/web/lib/privacy.ts` + `privacy.test.ts`). The support email comes from
  `NEXT_PUBLIC_SUPPORT_EMAIL`, falling back to `support@example.com` in local
  development; set a real inbox before submission.
- **Tests**: Vitest coverage for support email resolution, a Playwright spec that
  opens `/privacy` from `/login` without authentication, and refreshed dashboard
  screenshots including `docs/screenshots/privacy.png`.
- **Deployment guide** in `docs/deployment.md`: production Supabase settings,
  Vercel environment variables, GitHub Actions secrets/variables, release extension
  build, Chrome Web Store submission, and the post-launch checklist.
- **Docs cleanup**: README status/links/structure, `.env.example` adds
  `NEXT_PUBLIC_SUPPORT_EMAIL`, screenshot script captures `/privacy`.

## Verification

Run from the repository root with the backend worktree on `backend`:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

- `npm run test` - 174 web tests + 20 shared tests pass (including
  `privacy.test.ts`)
- `npm run test:e2e` - 6 Playwright specs pass against the production server
- `npm run build` - Next.js production build succeeds; `/privacy` is prerendered
  static and `/api/*` remains dynamic
- Dashboard screenshots recaptured from the production build with masked account
  details and no Next dev badge

## Still external

The repository work is complete. Only the account/deployment steps in
`docs/deployment.md` remain: deploy the backend, set production Supabase redirect
URLs and `NEXT_PUBLIC_SUPPORT_EMAIL`, configure GitHub secrets, submit the store
listing with the assets from the `frontend` branch, record the demo video, and
collect real feedback.
