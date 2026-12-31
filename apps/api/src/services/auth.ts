import { AppError } from '../errors';
import { toUserDto } from '../dto';
import { auditRepo, codesRepo, identitiesRepo, rateRepo, sessionsRepo, usersRepo } from '../repos';
import { hmacHex, newPublicId, randomCode, safeEqual, sha256Hex } from '../lib/crypto';
import { clearCookie } from '../lib/http';
import type { OpCtx, OpResult } from '../gateway/types';
import { createSession, need } from './sessions';

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const FIFTEEN_MIN = 900;

/**
 * Sign-up and sign-in are one flow: asking for a code never reveals whether the
 * address already has an account, and the account is created on first successful verification.
 */
export async function requestCode(ctx: OpCtx, p: { email: string }): Promise<OpResult> {
  const emailKey = await sha256Hex(p.email);
  if ((await rateRepo.hit(ctx.sql, `code:req:${emailKey}`, FIFTEEN_MIN, ctx.now)) > 5) throw new AppError('rate_limited');

  const code = randomCode();
  await codesRepo.invalidateForEmail(ctx.sql, p.email, ctx.now);
  await codesRepo.insert(ctx.sql, {
    email: p.email,
    codeHash: await hmacHex(ctx.config.pepper, `${p.email}:${code}`),
    now: ctx.now,
    expiresAt: ctx.now + CODE_TTL_MS,
  });
  await ctx.mailer.sendLoginCode(p.email, code);
  return { data: { sent: true } };
}

export async function verifyCode(ctx: OpCtx, p: { email: string; code: string }): Promise<OpResult> {
  const emailKey = await sha256Hex(p.email);
  if ((await rateRepo.hit(ctx.sql, `code:verify:${emailKey}`, FIFTEEN_MIN, ctx.now)) > 10) throw new AppError('rate_limited');

  const rejected = async () => {
    await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId: null, event: 'auth.login.failed', ipHash: ctx.ipHash, now: ctx.now });
    return new AppError('unauthorized', 'Invalid or expired code.');
  };

  const row = await codesRepo.latestActive(ctx.sql, p.email, ctx.now);
  if (!row || row.attempts >= MAX_ATTEMPTS) throw await rejected();
  const expected = await hmacHex(ctx.config.pepper, `${p.email}:${p.code}`);
  if (!safeEqual(expected, row.code_hash)) {
    await codesRepo.bumpAttempts(ctx.sql, row.id);
    throw await rejected();
  }
  if (!(await codesRepo.consume(ctx.sql, row.id, ctx.now))) throw await rejected();

  let user = await usersRepo.byEmail(ctx.sql, p.email);
  let isNewUser = false;
  if (!user) {
    user = await usersRepo.create(ctx.sql, { publicId: newPublicId(), email: p.email, now: ctx.now });
    await identitiesRepo.add(ctx.sql, { publicId: newPublicId(), userId: user.id, provider: 'email_code', subject: p.email, now: ctx.now });
    isNewUser = true;
  } else if (user.email_verified_at === null) {
    await usersRepo.markVerified(ctx.sql, user.id, ctx.now);
  }

  const cookie = await createSession(ctx, user.id);
  await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId: user.id, event: 'auth.login.success', ipHash: ctx.ipHash, now: ctx.now });
  return { data: { user: toUserDto(user), isNewUser }, cookies: [cookie] };
}

export async function logout(ctx: OpCtx): Promise<OpResult> {
  const { user, session } = need(ctx);
  await sessionsRepo.revokeById(ctx.sql, session.id, ctx.now);
  await auditRepo.log(ctx.sql, { publicId: newPublicId(), userId: user.id, event: 'auth.logout', ipHash: ctx.ipHash, now: ctx.now });
  return { data: { loggedOut: true }, cookies: [clearCookie(ctx.config)] };
}
