import { parseConfig } from './config';
import { runCleanup } from './cleanup';
import { d1Client } from './db/d1';
import type { Env } from './env';
import { createGateway } from './gateway/gateway';
import { makeMailer } from './mail';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    let gateway: (req: Request) => Promise<Response>;
    try {
      gateway = createGateway({ sql: d1Client(env.DB), config: parseConfig(env), mailer: makeMailer(env) });
    } catch {
      // Misconfiguration (for example a missing secret) must fail closed without detail.
      return new Response('Service unavailable', { status: 503 });
    }
    return gateway(request);
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await runCleanup(d1Client(env.DB), Date.now());
  },
} satisfies ExportedHandler<Env>;
