import { parseConfig } from './config';
import { d1Client } from './db/d1';
import type { Env } from './env';
import { createGateway } from './gateway/gateway';
import { createGoogleProvider, type GoogleProvider } from './google';
import { makeMailer } from './mail';

/** Cached per isolate so Google's signing keys are not re-fetched on every request. */
let cachedGoogle: { clientId: string; provider: GoogleProvider } | null = null;

/**
 * Shared by the standalone Worker (local dev, cron host) and the Pages Function
 * that serves /api/hello on the same origin as the web app.
 */
export async function handleRequest(request: Request, env: Env): Promise<Response> {
  let gateway: (req: Request) => Promise<Response>;
  try {
    const config = parseConfig(env);
    let google: GoogleProvider | null = null;
    if (config.google) {
      if (cachedGoogle?.clientId !== config.google.clientId) cachedGoogle = { clientId: config.google.clientId, provider: createGoogleProvider(config.google) };
      google = cachedGoogle.provider;
    }
    gateway = createGateway({ sql: d1Client(env.DB), config, mailer: makeMailer(env), google });
  } catch {
    // Misconfiguration (for example a missing secret) fails closed without detail.
    return new Response('Service unavailable', { status: 503 });
  }
  return gateway(request);
}
