import { parseConfig } from './config';
import { d1Client } from './db/d1';
import type { Env } from './env';
import { createGateway } from './gateway/gateway';
import { makeMailer } from './mail';

/**
 * Shared by the standalone Worker (local dev, cron host) and the Pages Function
 * that serves /api/hello on the same origin as the web app.
 */
export async function handleRequest(request: Request, env: Env): Promise<Response> {
  let gateway: (req: Request) => Promise<Response>;
  try {
    gateway = createGateway({ sql: d1Client(env.DB), config: parseConfig(env), mailer: makeMailer(env) });
  } catch {
    // Misconfiguration (for example a missing secret) fails closed without detail.
    return new Response('Service unavailable', { status: 503 });
  }
  return gateway(request);
}
