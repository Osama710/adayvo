import type { OpPayload } from '@adayvo/shared';
import { toUserDto } from '../dto';
import { usersRepo } from '../repos';
import type { OpCtx, OpResult } from '../gateway/types';
import { need } from './sessions';

export async function me(ctx: OpCtx): Promise<OpResult> {
  return { data: { user: toUserDto(need(ctx).user) } };
}

/** The user is taken from the session; the strict payload schema cannot carry email, ids or other fields. */
export async function updateProfile(ctx: OpCtx, p: OpPayload<'user.updateProfile'>): Promise<OpResult> {
  const { user } = need(ctx);
  await usersRepo.updateProfile(ctx.sql, user.id, ctx.now, p);
  const fresh = await usersRepo.byId(ctx.sql, user.id);
  return { data: { user: toUserDto(fresh ?? user) } };
}
