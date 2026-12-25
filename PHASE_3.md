# FixRecall Phase 3 — Cloud Sync & Fixes API

**What changed:** Your saved fixes now live in your private Supabase account instead of only inside Chrome's local storage. The extension calls a backend API to save and load fixes, and the backend uses Google's Gemini AI to create a "meaning fingerprint" (embedding) for every fix so Phase 4 can find them by meaning.

---

## 1. Layman's terms

### Before Phase 3

- You saved a fix in the side panel.
- It was stored **only** in that one Chrome profile's local storage.
- If you signed in on another computer or profile, your fixes were gone.
- Old fixes stayed hidden and were never uploaded.

### After Phase 3

- You sign in with Google inside the side panel.
- When you save a fix, it is sent to the FixRecall backend running at `http://localhost:3000` (your computer).
- The backend stores it in Supabase (a cloud database) under your user account.
- You can sign in from another Chrome profile with the same Google account and see the same fixes.
- Different Google accounts cannot see each other's fixes.
- A friendly loading spinner, empty-state card, error messages, and a **Retry** button appear if the backend is down or slow.
- Each fix gets a 768-number "meaning fingerprint" (an embedding) from Gemini, ready for Phase 4 semantic search.

### Simple analogy

Think of Phase 3 as moving your fix notebook from a desk drawer that only you can open at home (Chrome local storage) to a private, locked cloud notebook that you can open from any computer by signing in with your Google account.

---

## 2. Technical explanation

### Architecture

| Layer    | Component                               | Responsibility                                           |
| -------- | --------------------------------------- | -------------------------------------------------------- |
| Frontend | `apps/extension` (WXT, React, Tailwind) | Side panel UI, Google sign-in, authenticated API calls   |
| Shared   | `packages/shared` (Zod schemas)         | Type-safe request/response shapes used by both branches  |
| Backend  | `apps/web` (Next.js 16 App Router)      | Fixes API routes, auth, Gemini embeddings, rate limiting |
| Database | Supabase (PostgreSQL + pgvector)        | Stores fixes with owner-only Row Level Security          |
| AI       | Google Gemini `gemini-embedding-001`    | Creates 768-dimension embeddings from fix text           |

### Backend (`backend` branch)

**API routes**

- `GET /api/fixes` — lists the signed-in user's fixes, newest first.
- `POST /api/fixes` — validates a draft, generates a Gemini embedding, inserts the row.
- `PATCH /api/fixes/[id]` — partially updates a fix; re-embeds only if text changed.
- `DELETE /api/fixes/[id]` — deletes one of the user's fixes; 404 if missing or owned by someone else.

**Authentication & security**

- Every route requires `Authorization: Bearer <supabase_access_token>`.
- `authenticateRequest` verifies the token via Supabase `getClaims`.
- Each request creates a per-user Supabase client carrying the bearer token, so Row Level Security enforces owner-only access. No `service_role` key is used.
- Repository queries also filter by `user_id` as a second safety layer.

**Validation & errors**

- Shared Zod schemas (`fixDraftSchema`, `fixPatchSchema`, `fixResponseSchema`, `fixListResponseSchema`, `apiErrorResponseSchema`).
- All errors use the consistent envelope `{ "error": { "code", "message", "details?" } }`.
- Status codes: 200/201/204 on success; 400/401/404/429/500/503 on failure.

**Gemini embeddings**

- Calls `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent` with `x-goog-api-key`.
- Requests `outputDimensionality: 768` to match the `embedding vector(768)` column.
- Long text is chunked (~6,000 chars with 400-char overlap), averaged, and normalized.
- Retry/backoff (up to 4 attempts) honors `Retry-After` capped at 8 seconds; 20-second timeout.
- Missing `GEMINI_API_KEY` → `500 server_not_configured`; embedding failure → `503 embedding_unavailable`, nothing saved.
- `GEMINI_API_KEY` is server-only, never exposed to the extension.

**Rate limiting**

- Fixed-window in-memory limiter, 60 requests per minute per verified user ID.
- `429 rate_limited` with `Retry-After` header when exceeded.
- Stored on `globalThis` so both route bundles share one limiter instance.

**CORS**

- `chrome-extension://<id>` origins are allowed on the fixes API via `OPTIONS` preflight (`204`) and response headers.
- Web origins receive no CORS headers.
- `proxy.ts` skips `/api/*` so cookie-session middleware doesn't run on bearer-token routes.

### Frontend (`frontend` branch)

**API client** (`lib/api.ts`)

- Reads `WXT_PUBLIC_API_BASE_URL` (default `http://localhost:3000`).
- Sends the current Supabase access token as `Authorization: Bearer`.
- On `401`, refreshes the session once and retries; second `401` throws a friendly "session expired" error.
- Parses the shared error envelope into an `ApiError` and validates responses with shared Zod schemas.
- Network failures produce `ApiError(0, 'network_error', ...)`.

**Side panel**

- Loads fixes from `GET /api/fixes` after sign-in with loading, empty, saving, error, and Retry states.
- Saves through `POST /api/fixes` and prepends the returned fix.
- Clears fixes on sign-out so another account on the same profile never sees previous data.
- Old local-only fixes remain untouched and hidden; local storage now only holds pending right-click captures.
- Badge changed from "Local" to "Synced"; login copy updated for cloud sync.

**Configuration**

- `wxt.config.ts` grants host permission `http://localhost:3000/*`.
- `.env.example` and `lib/env.d.ts` document `WXT_PUBLIC_API_BASE_URL`.

### Schema fix (timestamps)

Supabase/PostgREST returns `timestamptz` values like `2026-12-24T10:00:00.123456+00:00`. The shared schemas use `z.iso.datetime({ offset: true })` so these offsets validate correctly.

---

## 3. How to verify

1. Save a fix in the side panel while signed in.
2. In Supabase Dashboard → Table Editor → `fixes`, confirm the row exists for your user.
3. Run:
   ```sql
   select user_id, title, source_url, vector_dims(embedding) as dims, created_at
   from fixes
   order by created_at desc
   limit 5;
   ```
   Expect `dims = 768` when `GEMINI_API_KEY` is set.
4. Open another Chrome profile, sign in with the same Google account — the fix appears.
5. Sign in with a different account — it does not appear.

---

## 4. Manual prerequisites

- Add `GEMINI_API_KEY` to `apps/web/.env.local` on the `backend` branch and restart `npm run dev`.
- Reload the extension from `apps/extension/.output/chrome-mv3` in `chrome://extensions`.
- `WXT_PUBLIC_API_BASE_URL` defaults to `http://localhost:3000`; override in `apps/extension/.env.local` if needed.

Never put `GEMINI_API_KEY`, service-role keys, or `.env.local` into git or chat.
