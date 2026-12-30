import { describe, expect, it } from 'vitest';
import { isUuidV4 } from '@adayvo/shared';
import { createTestApp } from './helpers';

const EMAIL = 'osama@example.com';

describe('passwordless sign-in', () => {
  it('creates an account on first verification and sets a hardened cookie', async () => {
    const app = createTestApp();
    const { res, cookie } = await app.signIn(EMAIL);
    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(true);
    expect(isUuidV4(res.body.data.user.id)).toBe(true);
    expect(res.body.data.user.email).toBe(EMAIL);
    const setCookie = res.cookies[0]!;
    expect(setCookie).toMatch(/^__Host-sid=/);
    for (const attr of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(setCookie).toContain(attr);
    expect(setCookie).not.toMatch(/Domain=/i);
    const token = setCookie.split(';')[0]!.split('=')[1]!;
    expect(res.text).not.toContain(token); // the session token never appears in a response body
    expect((await app.call('user.me', {}, { cookie })).body.data.user.email).toBe(EMAIL);
  });

  it('treats the second sign-in as an existing user', async () => {
    const app = createTestApp();
    const first = await app.signIn(EMAIL);
    const second = await app.signIn(EMAIL);
    expect(second.res.body.data.isNewUser).toBe(false);
    expect(second.res.body.data.user.id).toBe(first.res.body.data.user.id);
  });

  it('normalises email case', async () => {
    const app = createTestApp();
    const a = await app.signIn('Osama@Example.com');
    expect(a.res.body.data.user.email).toBe('osama@example.com');
  });

  it('does not reveal whether an account exists', async () => {
    const app = createTestApp();
    await app.signIn(EMAIL);
    const known = await app.call('auth.requestCode', { email: EMAIL });
    const unknown = await app.call('auth.requestCode', { email: 'nobody@example.com' });
    expect(known.status).toBe(unknown.status);
    expect(known.body.data).toEqual(unknown.body.data);
  });

  it('rejects wrong codes, and locks the code after five attempts', async () => {
    const app = createTestApp();
    await app.call('auth.requestCode', { email: EMAIL });
    const real = app.mailbox.at(-1)!.code;
    const wrong = real === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const r = await app.call('auth.verifyCode', { email: EMAIL, code: wrong });
      expect(r.body.error.code).toBe('unauthorized');
    }
    const late = await app.call('auth.verifyCode', { email: EMAIL, code: real });
    expect(late.body.error.code).toBe('unauthorized');
  });

  it('makes codes single-use and expiring', async () => {
    const app = createTestApp();
    const { code } = await app.signIn(EMAIL);
    const reuse = await app.call('auth.verifyCode', { email: EMAIL, code });
    expect(reuse.body.error.code).toBe('unauthorized');

    await app.call('auth.requestCode', { email: EMAIL });
    const fresh = app.mailbox.at(-1)!.code;
    app.clock.now += 11 * 60_000;
    expect((await app.call('auth.verifyCode', { email: EMAIL, code: fresh })).body.error.code).toBe('unauthorized');
  });

  it('invalidates older codes when a new one is requested', async () => {
    const app = createTestApp();
    await app.call('auth.requestCode', { email: EMAIL });
    const first = app.mailbox.at(-1)!.code;
    await app.call('auth.requestCode', { email: EMAIL });
    const second = app.mailbox.at(-1)!.code;
    if (first !== second) {
      expect((await app.call('auth.verifyCode', { email: EMAIL, code: first })).body.ok).toBe(false);
    }
    expect((await app.call('auth.verifyCode', { email: EMAIL, code: second })).body.ok).toBe(true);
  });

  it('rate-limits code requests per address', async () => {
    const app = createTestApp();
    const codes: string[] = [];
    for (let i = 0; i < 6; i++) {
      // vary IP so only the per-email limit can trigger
      codes.push((await app.call('auth.requestCode', { email: EMAIL }, { ip: `192.0.2.${i + 1}` })).body.error?.code ?? 'ok');
    }
    expect(codes.slice(0, 5)).toEqual(Array(5).fill('ok'));
    expect(codes[5]).toBe('rate_limited');
  });

  it('rejects malformed input', async () => {
    const app = createTestApp();
    expect((await app.call('auth.requestCode', { email: 'not-an-email' })).body.error.code).toBe('bad_request');
    expect((await app.call('auth.verifyCode', { email: EMAIL, code: '12ab56' })).body.error.code).toBe('bad_request');
    expect((await app.call('auth.requestCode', { email: EMAIL, isAdmin: true })).body.error.code).toBe('bad_request');
  });

  it('stores only a keyed hash of the code, never the code itself', async () => {
    const app = createTestApp();
    await app.call('auth.requestCode', { email: EMAIL });
    const code = app.mailbox.at(-1)!.code;
    const row = await app.sql.first<{ code_hash: string }>('SELECT code_hash FROM login_codes');
    expect(row!.code_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.code_hash).not.toContain(code);
  });
});

describe('sessions', () => {
  it('requires a session for protected operations', async () => {
    const { call } = createTestApp();
    for (const op of ['user.me', 'session.list', 'auth.logout']) {
      expect((await call(op)).body.error.code).toBe('unauthorized');
    }
    expect((await call('user.me', {}, { cookie: '__Host-sid=garbage' })).body.error.code).toBe('unauthorized');
  });

  it('logout revokes the session server-side and clears the cookie', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    const out = await app.call('auth.logout', {}, { cookie });
    expect(out.cookies[0]).toMatch(/Max-Age=0/);
    expect((await app.call('user.me', {}, { cookie })).body.error.code).toBe('unauthorized');
  });

  it('expires sessions', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    app.clock.now += 31 * 86_400_000;
    expect((await app.call('user.me', {}, { cookie })).body.error.code).toBe('unauthorized');
  });

  it('slides expiry while used, but never past the absolute limit', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    for (let i = 0; i < 3; i++) {
      app.clock.now += 25 * 86_400_000; // days 25, 50, 75: still inside the sliding and absolute windows
      expect((await app.call('user.me', {}, { cookie })).status).toBe(200);
    }
    app.clock.now += 25 * 86_400_000; // day 100: past the 90-day absolute limit
    expect((await app.call('user.me', {}, { cookie })).body.error.code).toBe('unauthorized');
  });

  it('stores only a hash of the session token', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    const token = cookie.split('=')[1]!;
    const row = await app.sql.first<{ token_hash: string }>('SELECT token_hash FROM sessions');
    expect(row!.token_hash).not.toBe(token);
    expect(row!.token_hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('profile', () => {
  it('updates only whitelisted fields', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    const r = await app.call('user.updateProfile', { displayName: 'Osama', timeZone: 'Asia/Karachi', locale: 'en-PK' }, { cookie });
    expect(r.body.data.user).toMatchObject({ displayName: 'Osama', timeZone: 'Asia/Karachi', locale: 'en-PK', email: EMAIL });
  });

  it('rejects mass-assignment attempts and bad values', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    for (const payload of [{ email: 'x@y.co' }, { id: 1 }, { emailVerified: false }, { timeZone: 'Mars/Base' }, {}]) {
      expect((await app.call('user.updateProfile', payload, { cookie })).body.error.code).toBe('bad_request');
    }
  });

  it('honours idempotency keys', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn(EMAIL);
    const first = await app.call('user.updateProfile', { displayName: 'One' }, { cookie, idem: 'idem-key-0001' });
    const second = await app.call('user.updateProfile', { displayName: 'Two' }, { cookie, idem: 'idem-key-0001' });
    expect(second.body.data).toEqual(first.body.data);
    expect((await app.call('user.me', {}, { cookie })).body.data.user.displayName).toBe('One');
    const third = await app.call('user.updateProfile', { displayName: 'Three' }, { cookie, idem: 'idem-key-0002' });
    expect(third.body.data.user.displayName).toBe('Three');
  });
});
