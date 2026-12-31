import { describe, expect, it } from 'vitest';
import type { GoogleIdentity, GoogleProvider } from '../src/google';
import { createTestApp } from './helpers';

class FakeGoogle implements GoogleProvider {
  lastNonce = '';
  lastChallenge = '';
  exchanged: { code: string; verifier: string }[] = [];
  identities = new Map<string, GoogleIdentity | Error>();
  authUrl(p: { state: string; nonce: string; codeChallenge: string }) {
    this.lastNonce = p.nonce;
    this.lastChallenge = p.codeChallenge;
    return `https://accounts.google.com/o/oauth2/v2/auth?state=${p.state}&nonce=${p.nonce}&code_challenge=${p.codeChallenge}`;
  }
  async exchangeCode(code: string, verifier: string) {
    this.exchanged.push({ code, verifier });
    const v = this.identities.get(code);
    if (v instanceof Error) throw v;
    return `token:${code}`;
  }
  async verifyIdToken(token: string, nonce: string) {
    if (nonce !== this.lastNonce) throw new Error('nonce mismatch');
    const id = this.identities.get(token.slice('token:'.length));
    if (!id || id instanceof Error) throw new Error('no identity');
    return id;
  }
}

const ident = (over: Partial<GoogleIdentity> = {}): GoogleIdentity => ({ sub: 'g-123', email: 'osama@example.com', emailVerified: true, name: 'Osama Khan', ...over });
const CODE = 'authcode-0001';

function setup() {
  const google = new FakeGoogle();
  const app = createTestApp({ google });
  async function begin() {
    const start = await app.call('auth.googleStart', {});
    const binder = start.cookies[0]!.split(';')[0]!;
    const state = new URL(start.body.data.url).searchParams.get('state')!;
    return { start, binder, state };
  }
  async function finish(state: string, binder: string | undefined, code = CODE) {
    return app.call('auth.googleCallback', { code, state }, binder ? { cookie: binder } : {});
  }
  async function signInWithGoogle(identity: GoogleIdentity, code = CODE) {
    google.identities.set(code, identity);
    const { binder, state } = await begin();
    return finish(state, binder, code);
  }
  return { app, google, begin, finish, signInWithGoogle };
}

describe('feature flag', () => {
  it('is off, and the operations are unavailable, when Google is not configured', async () => {
    const app = createTestApp();
    expect((await app.call('meta.features')).body.data).toEqual({ googleSignIn: false });
    expect((await app.call('auth.googleStart', {})).status).toBe(404);
    expect((await app.call('auth.googleCallback', { code: CODE, state: 'x'.repeat(30) })).status).toBe(404);
  });
  it('is on when a provider is configured', async () => {
    expect((await setup().app.call('meta.features')).body.data).toEqual({ googleSignIn: true });
  });
});

describe('google start', () => {
  it('returns Google’s URL and a hardened browser-binding cookie', async () => {
    const { begin, google, app } = setup();
    const { start, state } = await begin();
    expect(start.body.data.url).toMatch(/^https:\/\/accounts\.google\.com\//);
    const cookie = start.cookies[0]!;
    expect(cookie).toMatch(/^__Host-oauth=/);
    for (const attr of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) expect(cookie).toContain(attr);
    expect(cookie).not.toMatch(/Domain=/i);

    // The database holds hashes of the state, never the state itself, and the verifier stays server-side.
    const row = await app.sql.first<{ state_hash: string; code_verifier: string }>('SELECT state_hash, code_verifier FROM oauth_states');
    expect(row!.state_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.state_hash).not.toContain(state);
    expect(start.text).not.toContain(row!.code_verifier);
    expect(google.lastChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('sends a PKCE challenge that matches the verifier later given to Google', async () => {
    const { signInWithGoogle, google } = setup();
    google.identities.set(CODE, ident());
    await signInWithGoogle(ident());
    const verifier = google.exchanged[0]!.verifier;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const expected = btoa(String.fromCharCode(...digest)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(google.lastChallenge).toBe(expected);
    expect(verifier.length).toBeGreaterThanOrEqual(43);
  });
});

describe('google callback: signing in', () => {
  it('creates an account, uses the Google name, and starts a session', async () => {
    const { signInWithGoogle, app } = setup();
    const res = await signInWithGoogle(ident());
    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(true);
    expect(res.body.data.user).toMatchObject({ email: 'osama@example.com', displayName: 'Osama Khan', emailVerified: true });
    const sid = res.cookies.find((c) => c.startsWith('__Host-sid='))!;
    expect(sid).toContain('HttpOnly');
    expect(res.cookies.find((c) => c.startsWith('__Host-oauth='))).toMatch(/Max-Age=0/);
    const me = await app.call('user.me', {}, { cookie: sid.split(';')[0]! });
    expect(me.body.data.user.email).toBe('osama@example.com');
  });

  it('signs the same person in again without creating a second account', async () => {
    const { signInWithGoogle, app } = setup();
    const first = await signInWithGoogle(ident(), 'authcode-0001');
    const second = await signInWithGoogle(ident(), 'authcode-0002');
    expect(second.body.data.isNewUser).toBe(false);
    expect(second.body.data.user.id).toBe(first.body.data.user.id);
    expect((await app.sql.first<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n).toBe(1);
  });

  it('keys the account on Google’s sub, so a changed Google email cannot swap accounts', async () => {
    const { signInWithGoogle } = setup();
    const first = await signInWithGoogle(ident(), 'authcode-0001');
    const second = await signInWithGoogle(ident({ email: 'renamed@example.com' }), 'authcode-0002');
    expect(second.body.data.user.id).toBe(first.body.data.user.id);
    expect(second.body.data.user.email).toBe('osama@example.com');
  });

  it('links Google to an existing account with the same verified email', async () => {
    const { signInWithGoogle, app } = setup();
    const byCode = await app.signIn('osama@example.com');
    const res = await signInWithGoogle(ident({ sub: 'g-999' }));
    expect(res.body.data.isNewUser).toBe(false);
    expect(res.body.data.user.id).toBe(byCode.res.body.data.user.id);
    const providers = await app.sql.all<{ provider: string }>('SELECT provider FROM auth_identities ORDER BY id');
    expect(providers.map((p) => p.provider)).toEqual(['email_code', 'google']);
    const events = (await app.sql.all<{ event: string }>('SELECT event FROM audit_events')).map((e) => e.event);
    expect(events).toContain('auth.google.linked');
  });

  it('revokes sessions of a never-verified account before linking (pre-registration takeover)', async () => {
    const { signInWithGoogle, app } = setup();
    await app.sql.run("INSERT INTO users (public_id, email, created_at, updated_at) VALUES (?, 'osama@example.com', 1, 1)", crypto.randomUUID());
    await app.sql.run(
      "INSERT INTO sessions (public_id, user_id, token_hash, created_at, last_used_at, expires_at, absolute_expires_at) VALUES (?, 1, 'attacker-hash', 1, 1, 9999999999999, 9999999999999)",
      crypto.randomUUID(),
    );
    const res = await signInWithGoogle(ident());
    expect(res.status).toBe(200);
    const old = await app.sql.first<{ revoked_at: number | null }>("SELECT revoked_at FROM sessions WHERE token_hash = 'attacker-hash'");
    expect(old!.revoked_at).not.toBeNull();
    const user = await app.sql.first<{ email_verified_at: number | null }>('SELECT email_verified_at FROM users WHERE id = 1');
    expect(user!.email_verified_at).not.toBeNull();
  });
});

describe('google callback: rejections', () => {
  const noUsers = async (app: ReturnType<typeof setup>['app']) =>
    expect((await app.sql.first<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n).toBe(0);

  it('refuses a Google email that Google has not verified', async () => {
    const { signInWithGoogle, app } = setup();
    const res = await signInWithGoogle(ident({ emailVerified: false }));
    expect(res.status).toBe(401);
    expect(res.cookies.some((c) => c.startsWith('__Host-sid='))).toBe(false);
    await noUsers(app);
  });

  it('lets a state be used only once', async () => {
    const { begin, finish, google } = setup();
    google.identities.set(CODE, ident());
    const { binder, state } = await begin();
    expect((await finish(state, binder)).status).toBe(200);
    expect((await finish(state, binder)).status).toBe(401);
  });

  it('requires the cookie from the browser that started the flow', async () => {
    const { begin, finish, google, app } = setup();
    google.identities.set(CODE, ident());
    const victim = await begin();
    const attacker = await begin();
    expect((await finish(victim.state, undefined)).status).toBe(401); // no cookie at all
    expect((await finish(victim.state, attacker.binder)).status).toBe(401); // someone else's cookie
    await noUsers(app);
  });

  it('refuses unknown, forged and expired states', async () => {
    const { begin, finish, google, app } = setup();
    google.identities.set(CODE, ident());
    const { binder, state } = await begin();
    expect((await finish('f'.repeat(43), binder)).status).toBe(401);
    app.clock.now += 11 * 60_000;
    expect((await finish(state, binder)).status).toBe(401);
    await noUsers(app);
  });

  it('gives a generic error when Google or the token check fails, and records the reason privately', async () => {
    const { begin, finish, google, app } = setup();
    google.identities.set(CODE, new Error('token exchange rejected: secret detail'));
    const { binder, state } = await begin();
    const res = await finish(state, binder);
    expect(res.status).toBe(401);
    expect(res.text).not.toMatch(/secret detail|exchange|nonce|google rejected/i);
    expect(res.body.error.message).toBe('Google sign-in failed. Please try again.');
    const audit = await app.sql.first<{ detail: string }>("SELECT detail FROM audit_events WHERE event = 'auth.google.failed'");
    expect(audit!.detail).toContain('token exchange rejected');
    await noUsers(app);
  });

  it('refuses a token whose nonce does not belong to this flow', async () => {
    const { begin, finish, google, app } = setup();
    google.identities.set(CODE, ident());
    const { binder, state } = await begin();
    google.lastNonce = 'a-nonce-from-another-flow';
    expect((await finish(state, binder)).status).toBe(401);
    await noUsers(app);
  });

  it('validates the callback payload shape', async () => {
    const { app } = setup();
    expect((await app.call('auth.googleCallback', { code: 'short', state: 'x'.repeat(30) })).body.error.code).toBe('bad_request');
    expect((await app.call('auth.googleCallback', { code: CODE, state: 'bad state!' })).body.error.code).toBe('bad_request');
    expect((await app.call('auth.googleCallback', { code: CODE, state: 'x'.repeat(30), extra: 1 })).body.error.code).toBe('bad_request');
  });
});
