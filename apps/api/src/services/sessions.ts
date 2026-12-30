import { AppError } from '../errors';
import { toSessionDto } from '../dto';
import { auditRepo, sessionsRepo, usersRepo, type SessionRow, type UserRow } from '../repos';
import { newPublicId, randomToken, sha256Hex } from '../lib/crypto';
import { clearCookie, cookieName, readCookie, sessionCookie } from '../lib/http';
import type { Config } from '../config';
import type { SqlClient } from '../db/sql';
import type { OpCtx, OpResult } from '../gateway/types';

const DAY = 86_400_000;
export const SESSION_TTL_MS = 30 * DAY;
export const SESSION_ABSOLUTE_TTL_MS = 90 * DAY;
const TOUCH_INTERVAL_MS = 3_600_000;

export async function createSession(ctx: OpCtx, userId: number): Promise<string> {
  const token = randomToken(32);
  await sessionsRepo.create(ctx.sql, {
    publicId: newPublicId(),
    userId,
    tokenHash: await sha256Hex(token),
    now: ctx.now,
    expiresAt: ctx.now + SESSION_TTL_MS,
    absoluteExpiresAt: ctx.now + SESSION_ABSOLUTE_TTL_MS,
    userAgent: ctx.userAgent,
  });
  return sessionCookie(ctx.config, token, SESSION_TTL_MS / 1000);
}

/** Resolves the cookie to a live session and its user, or null. Slides expiry at most hourly. */
export async function resolveSession(
  sql: SqlClient,
  config: Config,
  cookieHeader: string | null,
  now: number,
): Promise<{ session: SessionRow; user: UserRow } | null> {
  const token = readCookie(cookieHeader, cookieName(config));
  if (!token || token.length > 128) return null;
  const session = await sessionsRepo.byTokenHash(sql, await sha256Hex(token), now);
  if (!session) return null;
  const user = await usersRepo.byId(sql, session.user_id);
  if (!user) return null;
  if (now - session.last_used_at > TOUCH_INTERVAL_MS) {
    const expiresAt = Math.min(now + SESSION_TTL_MS, session.absolute_expires_at);
    await sessionsRepo.touch(sql, session.id, now, expiresAt);
    session.last_used_at = now;
    session.expires_at = expiresAt;
  }
  return { session, user };
}

export async function listSessions(ctx: OpCtx): Promise<OpResult> {
  const { user, session } = need(ctx);
  const rows = await sessionsRepo.listActive(ctx.sql, user.id, ctx.now);
  return { data: { sessions: rows.map((r) => toSessionDto(r, session.id)) } };
}

export async function revokeSession(ctx: OpCtx, p: { sessionId: string }): Promise<OpResult> {
  const { user, session } = need(ctx);
  const { changes } = await sessionsRepo.revokeOwned(ctx.sql, p.sessionId, user.id, ctx.now);
  // Unknown and someone-else's sessions are indistinguishable on purpose.
  if (changes === 0) throw new AppError('not_found');
  await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId: user.id, event: 'session.revoked', ipHash: ctx.ipHash, now: ctx.now });
  const revokedCurrent = session.public_id === p.sessionId;
  return { data: { revoked: true }, ...(revokedCurrent ? { cookies: [clearCookie(ctx.config)] } : {}) };
}

export function need(ctx: OpCtx): { user: UserRow; session: SessionRow } {
  if (!ctx.user || !ctx.session) throw new AppError('unauthorized');
  return { user: ctx.user, session: ctx.session };
}
