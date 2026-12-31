import { MAX_BODY_BYTES, TIMESTAMP_WINDOW_MS, opSchemas, requestEnvelope, type OpName } from '@adayvo/shared';
import type { Config } from '../config';
import type { SqlClient } from '../db/sql';
import { AppError } from '../errors';
import { hmacHex, sha256Hex } from '../lib/crypto';
import { fail, ok } from '../lib/http';
import type { GoogleProvider } from '../google';
import type { Mailer } from '../mail';
import { idempotencyRepo, noncesRepo, rateRepo } from '../repos';
import { resolveSession } from '../services/sessions';
import { registry } from './registry';
import type { OpCtx, OpDef } from './types';

const PATH = '/api/hello';
const IP_LIMIT = { max: 120, windowSec: 60 };
const IDEMPOTENCY_TTL_MS = 24 * 3_600_000;

export interface GatewayDeps {
  sql: SqlClient;
  config: Config;
  mailer: Mailer;
  google?: GoogleProvider | null;
  now?: () => number;
}

/**
 * The single public entry point. Every request passes the same pipeline, in this order:
 * path/method -> origin -> content type -> size -> strict envelope -> timestamp window
 * -> per-IP limit -> nonce (replay) -> allowlisted op -> session -> per-op limit
 * -> strict payload -> idempotency -> handler.
 */
export function createGateway(deps: GatewayDeps) {
  const { sql, config, mailer } = deps;
  const google = deps.google ?? null;
  const clock = deps.now ?? Date.now;

  return async function gateway(req: Request): Promise<Response> {
    let requestId: string | null = null;
    try {
      if (new URL(req.url).pathname !== PATH) return fail(null, 'not_found');
      if (req.method !== 'POST') return fail(null, 'bad_request', { status: 405, headers: { Allow: 'POST' } });

      const origin = req.headers.get('origin');
      if (!origin || !config.allowedOrigins.includes(origin)) return fail(null, 'forbidden');
      if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
        return fail(null, 'bad_request');
      }
      if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return fail(null, 'too_large');
      const raw = await req.text();
      if (raw.length > MAX_BODY_BYTES) return fail(null, 'too_large');

      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return fail(null, 'bad_request');
      }
      const parsed = requestEnvelope.safeParse(json);
      if (!parsed.success) return fail(null, 'bad_request');
      const env = parsed.data;
      requestId = env.id;

      const now = clock();
      if (Math.abs(now - env.ts) > TIMESTAMP_WINDOW_MS) return fail(requestId, 'bad_request', { message: 'The request has expired.' });

      const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
      const ipHash = (await hmacHex(config.pepper, ip)).slice(0, 32);
      if ((await rateRepo.hit(sql, `ip:${ipHash}`, IP_LIMIT.windowSec, now)) > IP_LIMIT.max) return fail(requestId, 'rate_limited');

      if (!(await noncesRepo.claim(sql, await sha256Hex(env.nonce), now + 2 * TIMESTAMP_WINDOW_MS))) {
        return fail(requestId, 'replay');
      }

      if (!Object.hasOwn(registry, env.op)) return fail(requestId, 'bad_request');
      const opName = env.op as OpName;
      const def = registry[opName] as unknown as OpDef;

      const ctx: OpCtx = {
        sql, config, mailer, google, now, ipHash,
        cookieHeader: req.headers.get('cookie'),
        userAgent: (req.headers.get('user-agent') ?? '').slice(0, 200) || null,
        session: null,
        user: null,
      };
      if (def.auth === 'session') {
        const found = await resolveSession(sql, config, req.headers.get('cookie'), now);
        if (!found) return fail(requestId, 'unauthorized');
        ctx.session = found.session;
        ctx.user = found.user;
      }

      if ((await rateRepo.hit(sql, `op:${opName}:${ipHash}`, def.limit.windowSec, now)) > def.limit.max) {
        return fail(requestId, 'rate_limited');
      }

      const payload = opSchemas[opName].safeParse(env.payload);
      if (!payload.success) return fail(requestId, 'bad_request', { message: 'The request payload was not valid.' });

      const useIdem = Boolean(def.idempotent && env.idem && ctx.user);
      const scope = `${ctx.user?.id ?? 0}:${opName}`;
      if (useIdem) {
        const stored = await idempotencyRepo.get(sql, scope, env.idem as string, now);
        if (stored !== null) return ok(requestId, stored);
      }

      const result = await def.handler(ctx, payload.data as never);
      if (useIdem) await idempotencyRepo.put(sql, scope, env.idem as string, result.data, now + IDEMPOTENCY_TTL_MS);
      return ok(requestId, result.data, result.cookies);
    } catch (err) {
      if (err instanceof AppError) {
        // A custom message is only set where it is safe and useful to show; otherwise the generic text is used.
        return fail(requestId, err.code, err.message !== err.code ? { message: err.message } : {});
      }
      // Never expose internals; log only the error class so logs cannot capture secrets or user data.
      console.error('gateway error', err instanceof Error ? err.name : 'unknown');
      return fail(requestId, 'internal');
    }
  };
}
