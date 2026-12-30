import type { RawConfig } from './config';

/** Cloudflare bindings and variables available to the Worker. */
export interface Env extends RawConfig {
  DB: D1Database;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
}
