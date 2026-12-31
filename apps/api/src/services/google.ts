import { AppError } from '../errors';
import { toUserDto } from '../dto';
import { auditRepo, identitiesRepo, oauthRepo, sessionsRepo, usersRepo, type UserRow } from '../repos';
import { newPublicId, randomToken, safeEqual, sha256Base64Url, sha256Hex } from '../lib/crypto';
import { binderCookie, binderCookieName, clearBinderCookie, readCookie } from '../lib/http';
import type { OpCtx, OpResult } from '../gateway/types';
import { createSession } from './sessions';

const STATE_TTL_MS = 10 * 60_000;

/** Step 1: create a one-time flow record and hand back Google's authorisation URL. */
export async function googleStart(ctx: OpCtx): Promise<OpResult> {
  if (!ctx.google) throw new AppError('not_found');
  const state = randomToken(32);
  const nonce = randomToken(24);
  const codeVerifier = randomToken(48); // 64 URL-safe characters, inside PKCE's 43-128 range
  const binder = randomToken(32);
  await oauthRepo.create(ctx.sql, {
    stateHash: await sha256Hex(state),
    binderHash: await sha256Hex(binder),
    nonce,
    codeVerifier,
    now: ctx.now,
    expiresAt: ctx.now + STATE_TTL_MS,
  });
  const url = ctx.google.authUrl({ state, nonce, codeChallenge: await sha256Base64Url(codeVerifier) });
  return { data: { url }, cookies: [binderCookie(ctx.config, binder)] };
}

const cleanName = (name: string | null): string | null => {
  const n = (name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return n.length > 0 ? n : null;
};

/** Step 2: Google sent the browser back with a code. Verify everything, then sign in. */
export async function googleCallback(ctx: OpCtx, p: { code: string; state: string }): Promise<OpResult> {
  const google = ctx.google;
  if (!google) throw new AppError('not_found');
  const reject = async (reason: string, userId: number | null = null) => {
    await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId, event: 'auth.google.failed', ipHash: ctx.ipHash, detail: reason, now: ctx.now });
    return new AppError('unauthorized', 'Google sign-in failed. Please try again.');
  };

  const binder = readCookie(ctx.cookieHeader, binderCookieName(ctx.config));
  if (!binder) throw await reject('missing browser binding');
  // Consumed before anything else, so a state can never be replayed.
  const flow = await oauthRepo.consume(ctx.sql, await sha256Hex(p.state), ctx.now);
  if (!flow) throw await reject('unknown or expired state');
  if (!safeEqual(await sha256Hex(binder), flow.binder_hash)) throw await reject('browser mismatch');

  let identity;
  try {
    const idToken = await google.exchangeCode(p.code, flow.code_verifier);
    identity = await google.verifyIdToken(idToken, flow.nonce, ctx.now);
  } catch (err) {
    throw await reject(err instanceof Error ? err.message.slice(0, 80) : 'provider error');
  }
  if (!identity.emailVerified) throw await reject('google email not verified');

  let user: UserRow | null = null;
  let isNewUser = false;
  const known = await identitiesRepo.find(ctx.sql, 'google', identity.sub);
  if (known) {
    user = await usersRepo.byId(ctx.sql, known.user_id);
    if (!user) throw await reject('account unavailable', known.user_id);
  } else {
    const existing = await usersRepo.byEmail(ctx.sql, identity.email);
    if (existing) {
      // Link only because Google vouches for this exact address. If our own record of it was never
      // verified, sign out whatever was created before (guards against pre-registration takeover).
      if (existing.email_verified_at === null) {
        await sessionsRepo.revokeAllForUser(ctx.sql, existing.id, ctx.now);
        await usersRepo.markVerified(ctx.sql, existing.id, ctx.now);
      }
      user = existing;
      await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId: existing.id, event: 'auth.google.linked', ipHash: ctx.ipHash, now: ctx.now });
    } else {
      user = await usersRepo.create(ctx.sql, { publicId: newPublicId(), email: identity.email, now: ctx.now, displayName: cleanName(identity.name) });
      isNewUser = true;
    }
    await identitiesRepo.add(ctx.sql, { publicId: newPublicId(), userId: user.id, provider: 'google', subject: identity.sub, now: ctx.now });
  }

  const sessionCookie = await createSession(ctx, user.id);
  await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId: user.id, event: 'auth.google.login.success', ipHash: ctx.ipHash, now: ctx.now });
  return { data: { user: toUserDto(user), isNewUser }, cookies: [sessionCookie, clearBinderCookie(ctx.config)] };
}
