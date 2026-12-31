# Architecture

## Goals that shaped it

- Runs entirely on free Cloudflare tiers.
- One public endpoint, `POST /api/hello`; the browser never learns internal routes.
- Public identifiers are random UUIDv4 only. Database integer keys never leave the server.
- Persistence sits behind a small interface so a move to PostgreSQL does not touch services.

## Components

| Part | What it is |
|---|---|
| `packages/shared` | Zod schemas for the request envelope and every operation payload, public DTO types, UUIDv4 validation. Shared by browser and Worker so they cannot drift apart. |
| `apps/api` | The gateway and internal services. Services are plain TypeScript modules called in-process; they are not network endpoints. |
| `SqlClient` | The only database surface (`run`, `first`, `all`). `d1Client` adapts D1. Tests use in-memory SQLite, the engine behind D1. |
| `registry.ts` | The complete allowlist of operations. A request can only run what is listed here. |

## Request pipeline

Every request passes these steps in order, failing closed with a generic error:

1. Path and method (`POST /api/hello` only)
2. `Origin` must be on the allowlist (CSRF defence together with `SameSite=Lax`)
3. Content type, body size (16 KB)
4. Strict envelope validation (unknown fields rejected)
5. Timestamp within 60 seconds
6. Per-IP rate limit
7. Nonce claim (replay protection, stored in D1, pruned by cron)
8. Operation must exist in the allowlist
9. Session lookup (for operations that require it)
10. Per-operation rate limit
11. Strict payload validation (this blocks mass assignment)
12. Idempotency key check (for operations that opt in)
13. Handler

Identity always comes from the session cookie, never from the payload.

## Authentication

Sign-in is **passwordless**: a six-digit email code, plus Google sign-in (optional, switched on by configuration). Reasons:

- Workers' free plan allows about 10 ms of CPU per request, which cannot fit strong password hashing (Argon2id or PBKDF2 at recommended strength).
- No passwords means nothing to crack if the database leaks.

Codes are stored only as an HMAC, expire in 10 minutes, are single-use, and lock after 5 wrong attempts. Sessions are random 256-bit tokens stored only as SHA-256 hashes, with a 30-day sliding window and a 90-day absolute limit.

If the project later moves to a paid plan, a password hasher can be added behind an interface with versioned hashes. Nothing else changes.

## Web app

React, TypeScript, Vite, Tailwind v4, Motion, Lucide, TanStack Query, React Router. `lib/api.ts` is the only code that talks to the gateway: it builds the envelope, uses a fresh nonce per call, corrects for a wrong device clock using the server `Date` header, and turns errors into `ApiError`. The session cookie is HttpOnly, so the app never sees or stores the token; it only asks `user.me`. Screens show real data only; sections that are not built yet say so instead of showing placeholders. Motion respects the reduced-motion setting.

## Deployment (all free)

- Web app: Cloudflare Pages (`*.pages.dev`).
- API: the same gateway mounted at `/api/hello` through a Pages Function, so cookies are same-origin without a custom domain. `apps/api/src/worker.ts` is the standalone entry used for local development and the scheduled cleanup job.
- Database: D1. Migrations live in `apps/api/migrations`.
- Secrets (`AUTH_PEPPER`, mail provider key) are set with `wrangler secret put`, never committed.
- `ALLOWED_ORIGINS` must be set to the deployed origin.

## Email

Sending codes to real users needs a mail provider and, in practice, a verified domain. Until then, sign-in by email code only reaches addresses you control; Google sign-in will be the main route for other users. `ResendMailer` exists but has not been tested against the real service.
