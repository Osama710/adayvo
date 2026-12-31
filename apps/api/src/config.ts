export interface RawConfig {
  ALLOWED_ORIGINS?: string;
  AUTH_PEPPER?: string;
  APP_ENV?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Must be a page of the web app, for example https://adayvo.pages.dev/auth/google/callback */
  GOOGLE_REDIRECT_URI?: string;
}
export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}
export interface Config {
  allowedOrigins: string[];
  /** Secret used to HMAC login codes and hash IPs. Never logged or returned. */
  pepper: string;
  production: boolean;
  secureCookies: boolean;
  /** Null when Google sign-in is not configured (or configured incorrectly). */
  google: GoogleConfig | null;
}

let warned = false;
function parseGoogle(env: RawConfig, allowedOrigins: string[]): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = env.GOOGLE_REDIRECT_URI?.trim();
  if (!clientId && !clientSecret && !redirectUri) return null;
  const problem = (() => {
    if (!clientId || !clientSecret || !redirectUri) return 'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI must all be set';
    let url: URL;
    try {
      url = new URL(redirectUri);
    } catch {
      return 'GOOGLE_REDIRECT_URI is not a valid URL';
    }
    const localDev = env.APP_ENV === 'development' && url.hostname === 'localhost';
    if (url.protocol !== 'https:' && !localDev) return 'GOOGLE_REDIRECT_URI must use https';
    if (url.hash) return 'GOOGLE_REDIRECT_URI must not contain a fragment';
    if (!allowedOrigins.includes(url.origin)) return 'GOOGLE_REDIRECT_URI must be on an origin listed in ALLOWED_ORIGINS';
    return null;
  })();
  if (problem) {
    // Optional feature: stay up, switch Google sign-in off, and say why (no secrets in the message).
    if (!warned) console.error('Google sign-in disabled:', problem);
    warned = true;
    return null;
  }
  return { clientId: clientId as string, clientSecret: clientSecret as string, redirectUri: redirectUri as string };
}

export function parseConfig(env: RawConfig): Config {
  const pepper = env.AUTH_PEPPER ?? '';
  if (pepper.length < 32) throw new Error('AUTH_PEPPER must be at least 32 characters');
  const allowedOrigins = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowedOrigins.length === 0) throw new Error('ALLOWED_ORIGINS is required');
  return {
    allowedOrigins,
    pepper,
    production: env.APP_ENV === 'production',
    // Only plain-http local development may use non-Secure cookies.
    secureCookies: env.APP_ENV !== 'development',
    google: parseGoogle(env, allowedOrigins),
  };
}
