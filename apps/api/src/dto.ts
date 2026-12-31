import type { SessionDto, UserDto } from '@adayvo/shared';
import type { SessionRow, UserRow } from './repos';

/** The only place database rows become client data. Internal integer ids are never copied. */
export const toUserDto = (u: UserRow): UserDto => ({
  id: u.public_id,
  email: u.email,
  displayName: u.display_name,
  timeZone: u.time_zone,
  locale: u.locale,
  emailVerified: u.email_verified_at !== null,
  createdAt: new Date(u.created_at).toISOString(),
});

export const toSessionDto = (s: SessionRow, currentId: number): SessionDto => ({
  id: s.public_id,
  current: s.id === currentId,
  createdAt: new Date(s.created_at).toISOString(),
  lastUsedAt: new Date(s.last_used_at).toISOString(),
  device: s.user_agent,
});
