import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseConfig } from '../src/config';
import type { SqlClient, SqlValue } from '../src/db/sql';
import { createGateway } from '../src/gateway/gateway';
import type { GoogleProvider } from '../src/google';
import type { Mailer } from '../src/mail';

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), '../migrations');

/** In-memory SQLite (the engine behind D1) with the real migrations applied. */
export function memorySql(): SqlClient {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const f of readdirSync(migrationsDir).filter((n) => n.endsWith('.sql')).sort()) {
    db.exec(readFileSync(join(migrationsDir, f), 'utf8'));
  }
  return {
    async run(q: string, ...p: SqlValue[]) {
      return { changes: Number(db.prepare(q).run(...p).changes) };
    },
    async first<T>(q: string, ...p: SqlValue[]) {
      return ((db.prepare(q).get(...p) as T | undefined) ?? null) as T | null;
    },
    async all<T>(q: string, ...p: SqlValue[]) {
      return db.prepare(q).all(...p) as T[];
    },
  };
}

export const ORIGIN = 'https://app.test';

export interface CallOptions {
  cookie?: string;
  origin?: string | null;
  ip?: string;
  ts?: number;
  nonce?: string;
  id?: string;
  idem?: string;
  extra?: Record<string, unknown>;
  rawBody?: string;
  method?: string;
  path?: string;
  contentType?: string;
}
export interface CallResult {
  status: number;
  body: any;
  text: string;
  cookies: string[];
}

export function createTestApp(opts: { startAt?: number; google?: GoogleProvider | null } = {}) {
  const clock = { now: opts.startAt ?? Date.UTC(2026, 0, 1) };
  const mailbox: { to: string; code: string }[] = [];
  const mailer: Mailer = { async sendLoginCode(to, code) { mailbox.push({ to, code }); } };
  const config = parseConfig({ ALLOWED_ORIGINS: ORIGIN, AUTH_PEPPER: 'p'.repeat(40), APP_ENV: 'test' });
  const sql = memorySql();
  const gateway = createGateway({ sql, config, mailer, google: opts.google ?? null, now: () => clock.now });
  const responses: string[] = [];

  async function call(op: string, payload: Record<string, unknown> = {}, o: CallOptions = {}): Promise<CallResult> {
    const body =
      o.rawBody ??
      JSON.stringify({
        v: 1,
        id: o.id ?? crypto.randomUUID(),
        op,
        ts: o.ts ?? clock.now,
        nonce: o.nonce ?? crypto.randomUUID().replaceAll('-', ''),
        ...(o.idem ? { idem: o.idem } : {}),
        payload,
        ...o.extra,
      });
    const headers: Record<string, string> = {
      'content-type': o.contentType ?? 'application/json',
      'cf-connecting-ip': o.ip ?? '203.0.113.5',
      'user-agent': 'vitest',
    };
    if (o.origin !== null) headers.origin = o.origin ?? ORIGIN;
    if (o.cookie) headers.cookie = o.cookie;
    const res = await gateway(
      new Request(`https://app.test${o.path ?? '/api/hello'}`, { method: o.method ?? 'POST', headers, body: (o.method ?? 'POST') === 'GET' ? undefined : body }),
    );
    const text = await res.text();
    responses.push(text);
    let parsed: any = null;
    try { parsed = JSON.parse(text); } catch { /* non-JSON */ }
    return { status: res.status, body: parsed, text, cookies: res.headers.getSetCookie() };
  }

  /** Full passwordless sign-in. Returns the session cookie and user. */
  async function signIn(email: string, ip?: string) {
    const o = ip ? { ip } : {};
    await call('auth.requestCode', { email }, o);
    const code = mailbox.filter((m) => m.to === email.toLowerCase()).at(-1)!.code;
    const res = await call('auth.verifyCode', { email, code }, o);
    const cookie = (res.cookies[0] ?? '').split(';')[0]!;
    return { res, cookie, code };
  }

  return { call, signIn, clock, mailbox, sql, responses, config };
}
