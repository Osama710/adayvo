# Roadmap

## Phase 1: foundation and security

- [x] Monorepo, TypeScript, shared protocol package
- [x] D1 schema and migrations (users, identities, sessions, login codes, audit, nonces, rate limits, idempotency)
- [x] `/api/hello` gateway with allowlist, replay protection, rate limits, idempotency
- [x] Passwordless email-code sign-in, sessions, profile, session management
- [x] Tests: 39 passing, including cross-user isolation and no numeric ids in responses
- [x] Smoke-tested in `wrangler dev` with a local D1
- [ ] Web app: Vite, React, Tailwind, design system, sign-in and Today shell
- [ ] Google sign-in (Authorization Code with PKCE)
- [ ] Account export and deletion
- [ ] Optional payload encryption layer, behind a flag
- [ ] Security headers and CSP for the web app
- [ ] Pages Function adapter, deployment guide, CI (typecheck, tests, audit, secret scan)
- [ ] Logo and brand assets, with a record of the similar-mark search

## Phases 2 to 7

Daily lifestyle, fitness, nutrition, activity and recovery, insights, mobile production. See `docs/PRODUCT_SPEC.md`.

## Decisions on record

- Passwordless first because strong password hashing does not fit the free Workers CPU limit.
- npm workspaces instead of pnpm, to avoid extra tooling.
- Free tiers only; a custom domain is optional until real users need email codes.
