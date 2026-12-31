# ADAYVO

**Make Every Day Count.** A personal lifestyle, fitness, nutrition and family-wellbeing app built on small, consistent daily actions.

The full product specification lives in [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md).

## Status

Phase 1 (foundation and security) is in progress. Done and tested: monorepo, shared protocol, D1 schema, the `/api/hello` gateway, passwordless email-code sign-in, sessions, and the web app (design system, light/dark/system themes, sign-in, onboarding, Today shell, profile and device management, brand assets). Google sign-in is built and tested but waiting for your Google credentials. Not built yet: payload encryption, account export and deletion, offline support. See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Layout

```
apps/web          React + Vite + Tailwind PWA, plus the Pages Function that serves /api/hello
apps/api          The /api/hello gateway, services and D1 migrations (also runs as a Worker for local dev and cron)
packages/shared   Request envelope, per-operation schemas, public data types (used by web and api)
docs/             Architecture, API, security and roadmap documents
```

## Run it locally

Node 22.5 or newer is needed for the tests (they use the built-in `node:sqlite`).

```bash
npm install
npm test                      # unit and integration tests
npm run typecheck

cp apps/api/.dev.vars.example apps/api/.dev.vars   # then set AUTH_PEPPER
npm run db:migrate:local -w @adayvo/api
npm run dev:api               # terminal 1: API on http://localhost:8787
npm run dev:web               # terminal 2: app on http://localhost:5173
```

In development the sign-in code is printed in the `wrangler dev` terminal instead of being emailed.

## Documents

- [Architecture](docs/ARCHITECTURE.md)
- [API specification](docs/API_SPECIFICATION.md)
- [Security threat model](docs/SECURITY_THREAT_MODEL.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Brand guidelines](docs/BRAND_GUIDELINES.md)
- [Roadmap](docs/ROADMAP.md)
