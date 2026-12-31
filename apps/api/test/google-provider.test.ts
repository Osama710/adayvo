import { describe, expect, it } from 'vitest';
import { createGoogleProvider, type GoogleProvider } from '../src/google';

const cfg = { clientId: 'client-123.apps.googleusercontent.com', clientSecret: 'secret-xyz', redirectUri: 'https://app.test/auth/google/callback' };
const NOW = Date.UTC(2026, 0, 1);
const enc = new TextEncoder();

const b64u = (v: ArrayBuffer | string): string => {
  const bytes = typeof v === 'string' ? enc.encode(v) : new Uint8Array(v);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function makeKey(kid: string) {
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid, alg: 'RS256', use: 'sig' };
  return { pair, jwk };
}
async function sign(pair: { privateKey: CryptoKey }, header: object, payload: object) {
  const h = b64u(JSON.stringify(header));
  const p = b64u(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, enc.encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}
const claims = (over: Record<string, unknown> = {}) => ({
  iss: 'https://accounts.google.com',
  aud: cfg.clientId,
  sub: '1234567890',
  email: 'Me@Example.com',
  email_verified: true,
  name: 'Me Myself',
  nonce: 'n-1',
  iat: Math.floor(NOW / 1000),
  exp: Math.floor(NOW / 1000) + 3600,
  ...over,
});

function fakeFetch(keySets: object[][]) {
  const calls = { certs: 0, token: [] as { url: string; body: URLSearchParams }[] };
  let tokenResponse: Response | (() => Response) = new Response(JSON.stringify({ id_token: 'the.id.token' }));
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.includes('/oauth2/v3/certs')) {
      const set = keySets[Math.min(calls.certs, keySets.length - 1)];
      calls.certs++;
      return new Response(JSON.stringify({ keys: set }), { headers: { 'cache-control': 'public, max-age=3600' } });
    }
    if (u.includes('oauth2.googleapis.com/token')) {
      calls.token.push({ url: u, body: init?.body as URLSearchParams });
      return typeof tokenResponse === 'function' ? tokenResponse() : tokenResponse.clone();
    }
    throw new Error(`unexpected request ${u}`);
  }) as typeof fetch;
  return { fn, calls, setToken: (r: Response) => (tokenResponse = r) };
}

async function setup(kid = 'k1') {
  const key = await makeKey(kid);
  const net = fakeFetch([[key.jwk]]);
  const provider: GoogleProvider = createGoogleProvider(cfg, net.fn);
  const good = (over?: Record<string, unknown>, header: object = { alg: 'RS256', kid }) => sign(key.pair, header, claims(over));
  return { key, net, provider, good };
}

describe('verifyIdToken: accepts a correct token', () => {
  it('returns the identity with the email lower-cased', async () => {
    const { provider, good } = await setup();
    await expect(provider.verifyIdToken(await good(), 'n-1', NOW)).resolves.toEqual({ sub: '1234567890', email: 'me@example.com', emailVerified: true, name: 'Me Myself' });
  });
  it('reports an unverified email rather than hiding it', async () => {
    const { provider, good } = await setup();
    expect((await provider.verifyIdToken(await good({ email_verified: false }), 'n-1', NOW)).emailVerified).toBe(false);
    expect((await provider.verifyIdToken(await good({ email_verified: 'true' }), 'n-1', NOW)).emailVerified).toBe(false);
  });
});

describe('verifyIdToken: rejects bad tokens', () => {
  it.each([
    ['wrong audience', { aud: 'someone-else.apps.googleusercontent.com' }],
    ['wrong issuer', { iss: 'https://evil.example' }],
    ['expired token', { exp: Math.floor(NOW / 1000) - 600 }],
    ['issued in the future', { iat: Math.floor(NOW / 1000) + 3600 }],
    ['nonce from another flow', { nonce: 'n-2' }],
    ['missing subject', { sub: '' }],
    ['missing email', { email: undefined }],
  ])('%s', async (_name, over) => {
    const { provider, good } = await setup();
    await expect(provider.verifyIdToken(await good(over), 'n-1', NOW)).rejects.toThrow();
  });

  it('a signature from a different key, even with a known key id', async () => {
    const { provider } = await setup('k1');
    const other = await makeKey('k1');
    await expect(provider.verifyIdToken(await sign(other.pair, { alg: 'RS256', kid: 'k1' }, claims()), 'n-1', NOW)).rejects.toThrow(/signature/);
  });

  it('a tampered payload', async () => {
    const { provider, good } = await setup();
    const [h, , s] = (await good()).split('.') as [string, string, string];
    const forged = b64u(JSON.stringify(claims({ sub: 'admin' })));
    await expect(provider.verifyIdToken(`${h}.${forged}.${s}`, 'n-1', NOW)).rejects.toThrow(/signature/);
  });

  it('alg "none" and HMAC downgrade attempts', async () => {
    const { provider, key } = await setup();
    const none = `${b64u(JSON.stringify({ alg: 'none', kid: 'k1' }))}.${b64u(JSON.stringify(claims()))}.`;
    await expect(provider.verifyIdToken(none, 'n-1', NOW)).rejects.toThrow(/algorithm/);
    const hs = `${b64u(JSON.stringify({ alg: 'HS256', kid: 'k1' }))}.${b64u(JSON.stringify(claims()))}.${b64u('sig')}`;
    await expect(provider.verifyIdToken(hs, 'n-1', NOW)).rejects.toThrow(/algorithm/);
    const noKid = await sign(key.pair, { alg: 'RS256' }, claims());
    await expect(provider.verifyIdToken(noKid, 'n-1', NOW)).rejects.toThrow(/algorithm/);
  });

  it('malformed input', async () => {
    const { provider } = await setup();
    for (const bad of ['', 'a.b', 'a.b.c.d', '!!!.!!!.!!!']) await expect(provider.verifyIdToken(bad, 'n-1', NOW)).rejects.toThrow();
  });

  it('a key id Google does not publish', async () => {
    const { provider, key } = await setup();
    await expect(provider.verifyIdToken(await sign(key.pair, { alg: 'RS256', kid: 'ghost' }, claims()), 'n-1', NOW)).rejects.toThrow(/unknown signing key/);
  });
});

describe('verifyIdToken: signing-key handling', () => {
  it('fetches Google’s keys once and reuses them', async () => {
    const { provider, good, net } = await setup();
    await provider.verifyIdToken(await good(), 'n-1', NOW);
    await provider.verifyIdToken(await good(), 'n-1', NOW + 1000);
    expect(net.calls.certs).toBe(1);
  });

  it('picks up a rotated key, refreshing at most once a minute for unknown ids', async () => {
    const k1 = await makeKey('k1');
    const k2 = await makeKey('k2');
    const net = fakeFetch([[k1.jwk], [k1.jwk, k2.jwk]]);
    const provider = createGoogleProvider(cfg, net.fn);
    await provider.verifyIdToken(await sign(k1.pair, { alg: 'RS256', kid: 'k1' }, claims()), 'n-1', NOW);
    const later = NOW + 120_000;
    await expect(provider.verifyIdToken(await sign(k2.pair, { alg: 'RS256', kid: 'k2' }, claims({ iat: Math.floor(later / 1000), exp: Math.floor(later / 1000) + 3600 })), 'n-1', later)).resolves.toMatchObject({ sub: '1234567890' });
    expect(net.calls.certs).toBe(2);

    // Garbage key ids cannot be used to hammer Google: no second refresh inside a minute.
    for (let i = 0; i < 3; i++) await provider.verifyIdToken(await sign(k1.pair, { alg: 'RS256', kid: `junk${i}` }, claims()), 'n-1', later + 5000).catch(() => undefined);
    expect(net.calls.certs).toBe(2);
  });
});

describe('exchangeCode and authUrl', () => {
  it('sends the code, client secret, redirect URI and PKCE verifier to Google’s token endpoint', async () => {
    const { provider, net } = await setup();
    await expect(provider.exchangeCode('the-code', 'the-verifier')).resolves.toBe('the.id.token');
    const sent = net.calls.token[0]!;
    expect(sent.url).toBe('https://oauth2.googleapis.com/token');
    expect(Object.fromEntries(sent.body)).toEqual({
      code: 'the-code',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: 'the-verifier',
    });
  });

  it('throws when Google refuses or returns no ID token', async () => {
    const { provider, net } = await setup();
    net.setToken(new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(provider.exchangeCode('c', 'v')).rejects.toThrow(/rejected/);
    net.setToken(new Response('{"access_token":"x"}'));
    await expect(provider.exchangeCode('c', 'v')).rejects.toThrow(/no id token/);
  });

  it('builds an authorisation URL with state, nonce and an S256 challenge, and never the secret', async () => {
    const { provider } = await setup();
    const url = new URL(provider.authUrl({ state: 'S', nonce: 'N', codeChallenge: 'C' }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state: 'S',
      nonce: 'N',
      code_challenge: 'C',
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    expect(url.toString()).not.toContain(cfg.clientSecret);
  });
});
