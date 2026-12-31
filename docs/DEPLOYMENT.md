# Deployment (free Cloudflare tiers)

Shape: one Cloudflare Pages project serves the web app and, through a Pages Function, `/api/hello` on the same origin (first-party cookies, no CORS). A small separate Worker runs the cleanup cron. This was verified locally with `wrangler pages dev`; the commands against a real Cloudflare account below have **not** been run yet. If a flag differs, check `npx wrangler <command> --help`.

## One-time setup

```bash
npm install
npx wrangler login

# 1. Database
npx wrangler d1 create adayvo-db
#    copy the printed database_id into apps/web/wrangler.jsonc and apps/api/wrangler.jsonc
npx wrangler d1 migrations apply DB --remote --config apps/web/wrangler.jsonc

# 2. Pages project (the name decides the address, <name>.pages.dev)
npx wrangler pages project create adayvo --production-branch main
```

If `adayvo` is taken, pick another name and put the real address in `ALLOWED_ORIGINS` in `apps/web/wrangler.jsonc`. The origin must match exactly, because the gateway rejects every other origin.

## Secrets

```bash
# a long random value; generate with: openssl rand -base64 48
npx wrangler pages secret put AUTH_PEPPER --project-name adayvo
```

Optional, only when you have a mail provider and a verified sending domain:

```bash
npx wrangler pages secret put RESEND_API_KEY --project-name adayvo
npx wrangler pages secret put MAIL_FROM --project-name adayvo   # e.g. "ADAYVO <login@yourdomain>"
```

Without a mail provider, production cannot send sign-in codes (it fails closed, it never logs them). Until then, only local development works for email sign-in.

## Deploy

```bash
npm run build
npx wrangler pages deploy apps/web/dist --project-name adayvo --config apps/web/wrangler.jsonc

# cleanup cron (removes expired nonces, codes, rate-limit rows)
npx wrangler deploy --config apps/api/wrangler.jsonc
```

Do not set `AUTH_PEPPER` on the cron Worker. Its web endpoint then answers 503, so only the scheduled job runs.

## Config safety

The committed `wrangler.jsonc` files are production-safe (`APP_ENV=production`, Secure cookies). Local development values live in `.dev.vars` files (gitignored, examples included) and never ship.

## Local development

```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars    # set AUTH_PEPPER
npm run db:migrate:local -w @adayvo/api
npm run dev:api        # terminal 1: API on :8787 (codes print here)
npm run dev:web        # terminal 2: app on :5173, /api proxied to :8787
```

Or test the deployed shape: `npm run build`, then in `apps/web` copy `.dev.vars.example` to `.dev.vars`, run `npx wrangler d1 migrations apply DB --local` and `npx wrangler pages dev --port 8788`.
