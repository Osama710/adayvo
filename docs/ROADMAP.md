# Roadmap

## Phase 1: foundation and security

- [x] Monorepo, TypeScript, shared protocol package
- [x] D1 schema and migrations (users, identities, sessions, login codes, audit, nonces, rate limits, idempotency)
- [x] `/api/hello` gateway with allowlist, replay protection, rate limits, idempotency
- [x] Passwordless email-code sign-in, sessions, profile, session management
- [x] Tests: 99 passing across shared, api and web, including cross-user isolation and no numeric ids in responses
- [x] Smoke-tested in `wrangler dev` with a local D1
- [x] Web app: Vite, React, Tailwind, Motion; light/dark/system themes; sign-in, onboarding, Today shell, profile and devices; 18 tests; builds with a CSP-clean bundle
- [x] Pages Function adapter and Pages config; verified under `wrangler pages dev`
- [x] Security headers and strict CSP (`_headers`)
- [x] Logo and brand assets (SVG and PNG) with a recorded, partial name check
- [x] Google sign-in (Authorization Code with PKCE, state, nonce, ID-token verification); tested against fakes and locally signed tokens, **not yet against Google itself**
- [ ] Account export and deletion
- [ ] Optional payload encryption layer, behind a flag
- [x] Deployment guide (commands not yet run against a real account)
- [ ] CI (typecheck, tests, audit, secret scan): workflow file needs the GitHub `workflows` permission to push
- [ ] Offline support: service worker (manifest and icons exist)
- [ ] Performance: split the 163 kB (gzip) main bundle by route
- [ ] Visual QA in real browsers and an accessibility audit with tooling

## Phases 2 to 7

Daily lifestyle, fitness, nutrition, activity and recovery, insights, mobile production. See `docs/PRODUCT_SPEC.md`.

## Decisions on record

- Passwordless first because strong password hashing does not fit the free Workers CPU limit.
- npm workspaces instead of pnpm, to avoid extra tooling.
- Free tiers only; a custom domain is optional until real users need email codes.
