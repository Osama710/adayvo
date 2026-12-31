import { z } from 'zod';
import { zUuid } from './uuid';

export const zEmail = z.string().trim().toLowerCase().min(3).max(254).email();

const zTimeZone = z
  .string()
  .min(1)
  .max(64)
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, 'Unknown time zone');

const zLocale = z.string().max(35).regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/);

/** Payload schema for every allowlisted operation. All schemas are strict (no unknown fields). */
export const opSchemas = {
  'meta.ping': z.object({}).strict(),
  'meta.features': z.object({}).strict(),
  'auth.requestCode': z.object({ email: zEmail }).strict(),
  'auth.verifyCode': z.object({ email: zEmail, code: z.string().regex(/^\d{6}$/) }).strict(),
  'auth.googleStart': z.object({}).strict(),
  'auth.googleCallback': z
    .object({ code: z.string().min(10).max(2048), state: z.string().min(20).max(128).regex(/^[A-Za-z0-9_-]+$/) })
    .strict(),
  'auth.logout': z.object({}).strict(),
  'user.me': z.object({}).strict(),
  'user.updateProfile': z
    .object({
      displayName: z.string().trim().min(1).max(60).nullable().optional(),
      timeZone: zTimeZone.optional(),
      locale: zLocale.optional(),
    })
    .strict()
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update'),
  'session.list': z.object({}).strict(),
  'session.revoke': z.object({ sessionId: zUuid }).strict(),
} as const;

export type OpName = keyof typeof opSchemas;
export type OpPayload<K extends OpName> = z.infer<(typeof opSchemas)[K]>;

/** Public data shapes. Only opaque UUIDs ever appear here, never internal row ids. */
export interface UserDto {
  id: string;
  email: string;
  displayName: string | null;
  timeZone: string;
  locale: string;
  emailVerified: boolean;
  createdAt: string;
}
export interface SessionDto {
  id: string;
  current: boolean;
  createdAt: string;
  lastUsedAt: string;
  device: string | null;
}

/** What the client sends (before server-side normalisation such as lower-casing emails). */
export type OpInput<K extends OpName> = z.input<(typeof opSchemas)[K]>;

/** What each operation returns in `data`. */
export interface OpResults {
  'meta.ping': { pong: true };
  'meta.features': { googleSignIn: boolean };
  'auth.googleStart': { url: string };
  'auth.googleCallback': { user: UserDto; isNewUser: boolean };
  'auth.requestCode': { sent: true };
  'auth.verifyCode': { user: UserDto; isNewUser: boolean };
  'auth.logout': { loggedOut: true };
  'user.me': { user: UserDto };
  'user.updateProfile': { user: UserDto };
  'session.list': { sessions: SessionDto[] };
  'session.revoke': { revoked: true };
}
