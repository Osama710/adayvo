import { describe, expect, it } from 'vitest';
import { createTestApp } from './helpers';

describe('gateway request validation', () => {
  it('answers a valid ping', async () => {
    const { call } = createTestApp();
    const r = await call('meta.ping');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ v: 1, ok: true, data: { pong: true } });
  });

  it('only serves POST /api/hello', async () => {
    const { call } = createTestApp();
    expect((await call('meta.ping', {}, { path: '/api/other' })).status).toBe(404);
    expect((await call('meta.ping', {}, { method: 'GET' })).status).toBe(405);
  });

  it('rejects unknown or missing origins without touching the database', async () => {
    const { call, sql } = createTestApp();
    expect((await call('meta.ping', {}, { origin: 'https://evil.test' })).body.error.code).toBe('forbidden');
    expect((await call('meta.ping', {}, { origin: null })).body.error.code).toBe('forbidden');
    expect((await sql.first<{ n: number }>('SELECT COUNT(*) AS n FROM nonces'))!.n).toBe(0);
  });

  it('rejects non-JSON content types, malformed JSON and oversized bodies', async () => {
    const { call } = createTestApp();
    expect((await call('meta.ping', {}, { contentType: 'text/plain' })).body.error.code).toBe('bad_request');
    expect((await call('meta.ping', {}, { rawBody: '{nope' })).body.error.code).toBe('bad_request');
    const big = await call('meta.ping', {}, { rawBody: JSON.stringify({ pad: 'x'.repeat(20_000) }) });
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('too_large');
  });

  it('rejects unknown envelope fields and unknown operations', async () => {
    const { call } = createTestApp();
    expect((await call('meta.ping', {}, { extra: { admin: true } })).body.error.code).toBe('bad_request');
    expect((await call('admin.dropEverything')).body.error.code).toBe('bad_request');
    expect((await call('constructor')).body.error.code).toBe('bad_request');
    expect((await call('__proto__.polluted')).body.error.code).toBe('bad_request');
  });

  it('rejects stale and future timestamps', async () => {
    const { call, clock } = createTestApp();
    expect((await call('meta.ping', {}, { ts: clock.now - 120_000 })).body.error.code).toBe('bad_request');
    expect((await call('meta.ping', {}, { ts: clock.now + 120_000 })).body.error.code).toBe('bad_request');
    expect((await call('meta.ping', {}, { ts: clock.now - 30_000 })).status).toBe(200);
  });

  it('blocks replayed nonces', async () => {
    const { call } = createTestApp();
    const nonce = 'a'.repeat(24);
    expect((await call('meta.ping', {}, { nonce })).status).toBe(200);
    const again = await call('meta.ping', {}, { nonce });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('replay');
  });

  it('applies a per-IP limit', async () => {
    const { call } = createTestApp();
    let last = 200;
    for (let i = 0; i < 70; i++) last = (await call('meta.ping', {}, { ip: '198.51.100.9' })).status;
    expect(last).toBe(429);
    expect((await call('meta.ping', {}, { ip: '198.51.100.10' })).status).toBe(200);
  });

  it('never leaks internals on errors', async () => {
    const { call } = createTestApp();
    const r = await call('meta.ping', {}, { rawBody: '{"v":1' });
    expect(r.text).not.toMatch(/stack|sqlite|at \w+\.|node_modules/i);
  });
});

describe('configuration', () => {
  it('keeps Google sign-in off, instead of crashing, when its settings are incomplete or unsafe', async () => {
    const { parseConfig } = await import('../src/config');
    const base = { ALLOWED_ORIGINS: 'https://app.test', AUTH_PEPPER: 'p'.repeat(40), APP_ENV: 'production' };
    const good = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', GOOGLE_REDIRECT_URI: 'https://app.test/auth/google/callback' };
    expect(parseConfig({ ...base, ...good }).google).toEqual({ clientId: 'id', clientSecret: 'secret', redirectUri: good.GOOGLE_REDIRECT_URI });
    expect(parseConfig(base).google).toBeNull();
    expect(parseConfig({ ...base, GOOGLE_CLIENT_ID: 'id' }).google).toBeNull(); // partial
    expect(parseConfig({ ...base, ...good, GOOGLE_REDIRECT_URI: 'http://app.test/cb' }).google).toBeNull(); // not https
    expect(parseConfig({ ...base, ...good, GOOGLE_REDIRECT_URI: 'https://other.test/cb' }).google).toBeNull(); // not an allowed origin
    expect(parseConfig({ ...base, ...good, GOOGLE_REDIRECT_URI: 'https://app.test/cb#x' }).google).toBeNull(); // fragment
    // plain-http localhost is allowed only in development
    const dev = { ...base, APP_ENV: 'development', ALLOWED_ORIGINS: 'http://localhost:5173' };
    expect(parseConfig({ ...dev, ...good, GOOGLE_REDIRECT_URI: 'http://localhost:5173/auth/google/callback' }).google).not.toBeNull();
    expect(parseConfig({ ...base, ALLOWED_ORIGINS: 'http://localhost:5173', ...good, GOOGLE_REDIRECT_URI: 'http://localhost:5173/cb' }).google).toBeNull();
  });
});
