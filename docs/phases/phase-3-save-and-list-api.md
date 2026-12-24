# Phase 3 — Save and List API

_Completed across the `backend` branch (fixes CRUD API, Gemini embeddings, rate limiting) and the `frontend` branch (cloud-backed extension side panel)._

## In simple terms

Phase 3 moves saved fixes from Chrome's local storage into your private Supabase account:

- **Save to your account.** Saving a fix in the side panel sends it to the backend with your login token. The backend creates a 768-number "meaning fingerprint" (an embedding) using Gemini and stores it with the fix.
- **See your fixes anywhere.** Opening the extension in another Chrome profile and signing in with the same Google account loads the same fixes from the backend. A different Google account sees only its own fixes.
- **Clear loading, empty, and error states.** The side panel shows a spinner while fixes load, a friendly message if loading fails with a **Retry** button, an empty-state card when there are no fixes yet, and a clear message if saving fails.
- **Old local fixes are left alone.** Fixes saved before Phase 3 remain in Chrome storage but are not shown or uploaded; only new cloud saves appear.
- **Built for the next phase.** Each saved fix now has a vector ready for Phase 4 semantic search.

## What was built

### Backend branch (`backend`)

#### 1. Shared API contracts (`packages/shared`)

- `src/fix.ts` adds `fixPatchSchema` for partial updates: omitted fields stay omitted, the payload must contain at least one field, and the same title/tag/URL/length rules as `fixDraftSchema` apply.
- `src/api.ts` adds Zod schemas for the shared response shapes: `{ fix }`, `{ fixes }`, and `{ error: { code, message, details? } }`.
- `src/schemas.test.ts` covers partial patches, invalid patches, success envelopes, the error envelope, and Postgres `timestamptz` offsets.
- `createdAt`/`updatedAt` and search-result timestamps use `z.iso.datetime({ offset: true })` because Supabase/PostgREST serializes `timestamptz` values with a `+00:00` offset instead of `Z`.

#### 2. Fixes API routes (`apps/web`)

| Method   | Route             | Success                | Behavior                                                                                              |
| -------- | ----------------- | ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/fixes`      | `200 { fixes: Fix[] }` | Lists the signed-in user's fixes, newest first.                                                       |
| `POST`   | `/api/fixes`      | `201 { fix }`          | Validates a draft, generates an embedding, and inserts the row.                                       |
| `PATCH`  | `/api/fixes/[id]` | `200 { fix }`          | Merges a partial update onto the existing fix; re-embeds only when title/error/solution/note changes. |
| `DELETE` | `/api/fixes/[id]` | `204` (empty body)     | Deletes a fix; returns 404 if it does not exist or belongs to someone else.                           |

- Every route starts with `authenticateRequest(request)` from Phase 2, so missing or invalid tokens get `401 unauthorized` before any data is touched.
- Requests are validated with the shared Zod schemas. Invalid JSON returns `400 invalid_json`, invalid UUIDs return `400 invalid_id`, and field errors return `400 validation_error` with `details: [{ path, message }]`.
- All errors use `{ "error": { "code", "message", "details?" } }` and include `Cache-Control: no-store`.
- Success responses use the camelCase `Fix` shape from `@fixrecall/shared`; the embedding vector is never returned.
- `app/api/fixes/route.ts` and `app/api/fixes/[id]/route.ts` are thin wrappers around testable handlers in `lib/fixes/handlers.ts`.
- `lib/api/cors.ts` allows `chrome-extension://<id>` origins on the fixes API: `OPTIONS` returns `204` with `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods` (`GET, POST, PATCH, DELETE, OPTIONS`), `Access-Control-Allow-Headers` (`Authorization, Content-Type`), `Access-Control-Max-Age`, and private/local-network opt-in headers when requested. All responses, including errors, echo the allowed origin; web origins receive no CORS headers. `proxy.ts` skips `/api/*` so cookie-session middleware does not run on Bearer-token routes.

#### 3. Supabase access with RLS (`apps/web/lib/fixes`, `lib/supabase/user-client.ts`)

- `createUserSupabaseClient(accessToken)` creates a per-request Supabase client using the public project URL, the publishable key, and the user's Bearer token. Queries run as the `authenticated` role, so Row Level Security applies on every API call. No `service_role` key is needed.
- `lib/fixes/repository.ts` also filters every query by `user_id` as a second layer of protection.
- `lib/fixes/map.ts` maps database snake_case columns to the shared camelCase `Fix` type and serializes vectors in pgvector text format.
- `lib/fixes/service.ts` owns the business rules: creating embeds the fix text first and never inserts without a vector; updating loads the existing row, merges the patch, re-validates the merged fix (it must still have an error or solution), and only re-embeds when a text field changed.
- `PATCH` and `DELETE` return `404 not_found` for missing rows or rows owned by another account.

#### 4. Gemini embeddings (`apps/web/lib/embeddings`)

- `gemini.ts` calls `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent` with the `x-goog-api-key` header and requests `outputDimensionality: 768` to match `fixes.embedding vector(768)`.
- The embedding input combines `Title`, `Error`, `Solution`, and `Note` sections (empty sections omitted).
- `text.ts` splits long input into overlapping chunks (6,000 characters, 400-character overlap), embeds each chunk, averages the vectors, and normalizes the result to unit length.
- Retryable errors (`429`, `408`, `5xx`, network failures, invalid JSON/payloads) retry up to 4 attempts with exponential backoff plus jitter. A numeric `Retry-After` header is honored and capped at 8 seconds. Non-retryable `4xx` responses fail immediately with a configuration error.
- Each request has a 20-second timeout. If embeddings still fail, the API returns `503 embedding_unavailable` and saves nothing.
- `GEMINI_API_KEY` is server-only. A missing key returns `500 server_not_configured`; `GEMINI_EMBEDDING_MODEL` can optionally override the default model.

#### 5. Rate limiting (`apps/web/lib/rate-limit.ts`)

- Fixed-window in-memory limiter keyed by verified user ID: 60 requests per minute.
- Exceeding it returns `429 rate_limited` with a `Retry-After` header.
- The limiter instance is stored on `globalThis` so both `/api/fixes` routes share it across route bundles and dev hot reloads. It is still per server instance and resets on restart, which is acceptable for Phase 3's simple limit.

#### 6. Tests

- `lib/embeddings/text.test.ts`: embedding text building, chunking, vector averaging/normalization, and validation.
- `lib/embeddings/gemini.test.ts`: request payload/headers, 429 retry with `Retry-After`, exponential backoff on 5xx, network retry, fail-fast on auth errors, wrong-dimension retries, long-text chunking, and missing key handling — all with a mocked `fetch`.
- `lib/rate-limit.test.ts`: per-user windows, reset behavior, and option validation.
- `lib/fixes/map.test.ts`: row/DTO mapping and pgvector formatting.
- `lib/fixes/service.test.ts`: list/create/update/delete rules, re-embed decisions, merged validation, and "no save on embedding failure".
- `lib/fixes/handlers.test.ts`: status codes 200/201/204/400/401/404/429/500/503, error envelope shape, `Retry-After`, and auth skipping service work.
- `lib/api/cors.test.ts`: extension-origin preflight headers, private/local-network opt-ins, rejecting web/missing origins, CORS headers on errors, 204 bodies, and the unexpected-error envelope.
- `app/api/fixes/**/route.test.ts`: `OPTIONS` preflight returns `204` with CORS headers, and unauthenticated GET/POST/PATCH/DELETE return `401` with CORS headers.

### Frontend branch (`frontend`)

- `lib/api.ts` is the authenticated API client. It reads `WXT_PUBLIC_API_BASE_URL` (default `http://localhost:3000`), sends the current Supabase access token, refreshes the session once on 401, parses the shared error envelope into an `ApiError`, and validates responses with shared Zod schemas.
- The side panel now loads fixes from `GET /api/fixes` after sign-in, saves through `POST /api/fixes`, and shows loading, load-error with **Retry**, empty, saving, and save-error states.
- Signing out clears the in-memory fix list so another account on the same Chrome profile never sees the previous user's fixes.
- Local storage is now used only for pending right-click captures; old local-only fixes remain untouched and hidden.
- `wxt.config.ts` grants host access to the local backend (`http://localhost:3000/*`).
- Shared `fixPatchSchema` and API envelope schemas match the backend branch.
- `lib/api.test.ts` covers bearer auth, 401 refresh-and-retry, expired sessions, draft validation, error envelopes, network failures, invalid payloads, Postgres `+00:00` timestamp responses, and base-URL configuration. `lib/storage.test.ts` now covers only pending captures and confirms legacy local fixes are left untouched.

## Verification

Automated checks run locally on this machine:

| Check                           | Result                                                                  |
| ------------------------------- | ----------------------------------------------------------------------- |
| `backend` branch: typecheck     | passed                                                                  |
| `backend` branch: lint          | passed                                                                  |
| `backend` branch: tests         | 91 passed (web 78 + shared 13)                                          |
| `backend` branch: format check  | passed                                                                  |
| `backend` branch: build         | Next.js production build succeeded (including `/api/fixes`)             |
| Manual preflight check          | `OPTIONS /api/fixes` returned `204` with extension CORS headers         |
| `frontend` branch: typecheck    | passed                                                                  |
| `frontend` branch: lint         | passed                                                                  |
| `frontend` branch: tests        | 51 passed (extension 38 + shared 13)                                    |
| `frontend` branch: format check | passed                                                                  |
| `frontend` branch: build        | `.output/chrome-mv3` built; manifest includes `http://localhost:3000/*` |

### What still needs your Gemini key and manual check

The unit tests mock Gemini and Supabase, so a real embedding call needs your key:

1. Create a Gemini API key in **Google AI Studio → API Keys** (<https://aistudio.google.com/app/apikey>).
2. Add `GEMINI_API_KEY=...` to `apps/web/.env.local` (never in the extension, git, or chat) and restart the backend.
3. Build/reload the extension and sign in.
4. Save a fix and confirm the side panel shows it.
5. In **Supabase → Table Editor → fixes**, confirm the row exists for your user and `embedding` is non-null with 768 values (for example `select user_id, title, vector_dims(embedding) from fixes order by created_at desc limit 5;`).
6. Open a second Chrome profile, load the extension, sign in with the same Google account, and confirm the fix appears.
7. Sign in with the other test account and confirm it does not see the first account's fixes.

## Security notes

- `GEMINI_API_KEY` is server-only; it is never exposed through `NEXT_PUBLIC_*` or the extension.
- No `service_role` key is used. All fixes queries run through a client carrying the user's token, with RLS enabled and an extra `user_id` filter.
- Embeddings are omitted from API responses and from logs.
- The rate limit is per verified user ID, not per IP, and only counts authenticated requests.
- `.env.local` files remain ignored by git; `.env.example` documents variable names only.
