import type { GoogleConfig } from './config';

export interface GoogleIdentity {
  /** Google's stable account id. Identity is keyed on this, never on the email. */
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
}

/** The seam between our flow and Google, so the flow logic can be tested without the network. */
export interface GoogleProvider {
  authUrl(p: { state: string; nonce: string; codeChallenge: string }): string;
  /** Exchanges the one-time code (server side, with the client secret and PKCE verifier) for an ID token. */
  exchangeCode(code: string, codeVerifier: string): Promise<string>;
  /** Checks signature, issuer, audience, expiry, nonce and email verification. Throws on any problem. */
  verifyIdToken(idToken: string, expectedNonce: string, nowMs: number): Promise<GoogleIdentity>;
}

/** A public RSA key from Google's key set (JWK format). */
type Jwk = Record<string, unknown> & { kid?: string; kty?: string };

export class GoogleAuthError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'GoogleAuthError';
  }
}

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const CLOCK_SKEW_MS = 60_000;

const b64urlToBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const decodeJson = (s: string): Record<string, unknown> => {
  const v: unknown = JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new GoogleAuthError('bad token json');
  return v as Record<string, unknown>;
};

export function createGoogleProvider(cfg: GoogleConfig, fetchFn: typeof fetch = fetch): GoogleProvider {
  let keys = new Map<string, Jwk>();
  let keysExpireAt = 0;
  let lastRefreshAt = 0;

  async function refreshKeys(nowMs: number): Promise<void> {
    lastRefreshAt = nowMs;
    const res = await fetchFn(JWKS_URL);
    if (!res.ok) throw new GoogleAuthError('jwks unavailable');
    const body = (await res.json()) as { keys?: Jwk[] };
    const next = new Map<string, Jwk>();
    for (const k of body.keys ?? []) if (k.kid && k.kty === 'RSA') next.set(k.kid, k);
    const maxAge = /max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1];
    keys = next;
    keysExpireAt = nowMs + (maxAge ? Number(maxAge) : 3600) * 1000;
  }

  async function keyFor(kid: string, nowMs: number): Promise<Jwk> {
    if (nowMs >= keysExpireAt) await refreshKeys(nowMs);
    let jwk = keys.get(kid);
    // An unknown key id may mean Google rotated keys: refresh once, but not more than once a minute.
    if (!jwk && nowMs - lastRefreshAt > 60_000) {
      await refreshKeys(nowMs);
      jwk = keys.get(kid);
    }
    if (!jwk) throw new GoogleAuthError('unknown signing key');
    return jwk;
  }

  return {
    authUrl({ state, nonce, codeChallenge }) {
      const q = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: cfg.redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      });
      return `${AUTH_ENDPOINT}?${q.toString()}`;
    },

    async exchangeCode(code, codeVerifier) {
      const res = await fetchFn(TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.redirectUri,
          grant_type: 'authorization_code',
          code_verifier: codeVerifier,
        }),
      });
      if (!res.ok) throw new GoogleAuthError('token exchange rejected');
      const body = (await res.json()) as { id_token?: unknown };
      if (typeof body.id_token !== 'string') throw new GoogleAuthError('no id token');
      return body.id_token;
    },

    async verifyIdToken(idToken, expectedNonce, nowMs) {
      const parts = idToken.split('.');
      if (parts.length !== 3) throw new GoogleAuthError('malformed token');
      const [h, p, sig] = parts as [string, string, string];
      const header = decodeJson(h);
      // Only RS256 with a key id. This rejects "none" and HMAC-with-public-key downgrade tricks.
      if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new GoogleAuthError('unsupported algorithm');

      const key = await crypto.subtle.importKey('jwk', (await keyFor(header.kid, nowMs)) as never, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(sig), new TextEncoder().encode(`${h}.${p}`));
      if (!valid) throw new GoogleAuthError('bad signature');

      const c = decodeJson(p);
      if (typeof c.iss !== 'string' || !ISSUERS.includes(c.iss)) throw new GoogleAuthError('bad issuer');
      if (c.aud !== cfg.clientId) throw new GoogleAuthError('bad audience');
      if (typeof c.exp !== 'number' || c.exp * 1000 + CLOCK_SKEW_MS < nowMs) throw new GoogleAuthError('token expired');
      if (typeof c.iat === 'number' && c.iat * 1000 - CLOCK_SKEW_MS > nowMs) throw new GoogleAuthError('token from the future');
      if (c.nonce !== expectedNonce) throw new GoogleAuthError('nonce mismatch');
      if (typeof c.sub !== 'string' || c.sub.length === 0 || typeof c.email !== 'string') throw new GoogleAuthError('missing claims');
      return {
        sub: c.sub,
        email: c.email.trim().toLowerCase(),
        emailVerified: c.email_verified === true,
        name: typeof c.name === 'string' ? c.name : null,
      };
    },
  };
}
