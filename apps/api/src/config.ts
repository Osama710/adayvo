export interface RawConfig {
  ALLOWED_ORIGINS?: string;
  AUTH_PEPPER?: string;
  APP_ENV?: string;
}
export interface Config {
  allowedOrigins: string[];
  /** Secret used to HMAC login codes and hash IPs. Never logged or returned. */
  pepper: string;
  production: boolean;
  secureCookies: boolean;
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
  };
}
