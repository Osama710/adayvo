import type { OpName, OpPayload } from '@adayvo/shared';
import type { Config } from '../config';
import type { SqlClient } from '../db/sql';
import type { GoogleProvider } from '../google';
import type { Mailer } from '../mail';
import type { SessionRow, UserRow } from '../repos';

export interface OpCtx {
  sql: SqlClient;
  config: Config;
  mailer: Mailer;
  /** Null when Google sign-in is not configured. */
  google: GoogleProvider | null;
  now: number;
  cookieHeader: string | null;
  ipHash: string;
  userAgent: string | null;
  /** Set only for operations declared with auth: 'session'. Identity always comes from here, never from the payload. */
  session: SessionRow | null;
  user: UserRow | null;
}
export interface OpResult {
  data: unknown;
  cookies?: string[];
}
export interface OpDef<K extends OpName = OpName> {
  auth: 'none' | 'session';
  /** Per-IP fixed window limit for this operation. */
  limit: { max: number; windowSec: number };
  idempotent?: boolean;
  handler: (ctx: OpCtx, payload: OpPayload<K>) => Promise<OpResult>;
}
export type Registry = { [K in OpName]: OpDef<K> };
