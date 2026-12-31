import { handleRequest } from '../../../api/src/handler';
import type { Env } from '../../../api/src/env';

/** Pages Function: serves the gateway at /api/hello on the same origin as the app (first-party cookies). */
export const onRequest: PagesFunction<Env> = ({ request, env }) => handleRequest(request, env);
