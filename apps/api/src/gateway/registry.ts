import { logout, requestCode, verifyCode } from '../services/auth';
import { googleCallback, googleStart } from '../services/google';
import { listSessions, revokeSession } from '../services/sessions';
import { me, updateProfile } from '../services/user';
import type { Registry } from './types';

/**
 * The complete allowlist of operations. If an operation is not listed here the
 * gateway cannot run it, and nothing in the payload can select a handler or a URL.
 */
export const registry: Registry = {
  'meta.ping': { auth: 'none', limit: { max: 60, windowSec: 60 }, handler: async () => ({ data: { pong: true } }) },
  'meta.features': { auth: 'none', limit: { max: 60, windowSec: 60 }, handler: async (ctx) => ({ data: { googleSignIn: ctx.google !== null } }) },
  'auth.googleStart': { auth: 'none', limit: { max: 10, windowSec: 60 }, handler: googleStart },
  'auth.googleCallback': { auth: 'none', limit: { max: 10, windowSec: 60 }, handler: googleCallback },
  'auth.requestCode': { auth: 'none', limit: { max: 10, windowSec: 60 }, handler: requestCode },
  'auth.verifyCode': { auth: 'none', limit: { max: 20, windowSec: 60 }, handler: verifyCode },
  'auth.logout': { auth: 'session', limit: { max: 20, windowSec: 60 }, handler: logout },
  'user.me': { auth: 'session', limit: { max: 120, windowSec: 60 }, handler: me },
  'user.updateProfile': { auth: 'session', limit: { max: 30, windowSec: 60 }, idempotent: true, handler: updateProfile },
  'session.list': { auth: 'session', limit: { max: 60, windowSec: 60 }, handler: listSessions },
  'session.revoke': { auth: 'session', limit: { max: 30, windowSec: 60 }, handler: revokeSession },
};
