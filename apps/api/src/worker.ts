import { runCleanup } from './cleanup';
import { d1Client } from './db/d1';
import type { Env } from './env';
import { handleRequest } from './handler';

export default {
  fetch: (request: Request, env: Env): Promise<Response> => handleRequest(request, env),

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await runCleanup(d1Client(env.DB), Date.now());
  },
} satisfies ExportedHandler<Env>;
