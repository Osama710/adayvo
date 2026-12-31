import type { ErrorCode } from '@adayvo/shared';
import type { Config } from '../config';

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  rate_limited: 429,
  replay: 409,
  too_large: 413,
  conflict: 409,
  internal: 500,
};

const MESSAGE: Record<ErrorCode, string> = {
  bad_request: 'The request was not valid.',
  unauthorized: 'Authentication is required.',
  forbidden: 'This request is not allowed.',
  not_found: 'Not found.',
  rate_limited: 'Too many requests. Please try again later.',
  replay: 'This request was already processed.',
  too_large: 'The request is too large.',
  conflict: 'The request conflicts with the current state.',
  internal: 'Something went wrong.',
};

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function json(body: unknown, status: number, cookies: string[] = [], extra: Record<string, string> = {}) {
  const headers = new Headers({ ...BASE_HEADERS, ...extra });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
}

export const ok = (id: string, data: unknown, cookies: string[] = []) =>
  json({ v: 1, id, ok: true, data }, 200, cookies);

export function fail(
  id: string | null,
  code: ErrorCode,
  opts: { message?: string; status?: number; headers?: Record<string, string> } = {},
) {
  return json(
    { v: 1, id, ok: false, error: { code, message: opts.message ?? MESSAGE[code] } },
    opts.status ?? STATUS[code],
    [],
    opts.headers,
  );
}

export const cookieName = (c: Config) => (c.secureCookies ? '__Host-sid' : 'sid');

const attrs = (c: Config, maxAge: number) =>
  `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${c.secureCookies ? '; Secure' : ''}`;

export const sessionCookie = (c: Config, token: string, maxAgeSec: number) =>
  `${cookieName(c)}=${token}; ${attrs(c, maxAgeSec)}`;
export const clearCookie = (c: Config) => `${cookieName(c)}=; ${attrs(c, 0)}`;

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

/** Ties an in-progress Google sign-in to the browser that started it (blocks login CSRF). */
export const binderCookieName = (c: Config) => (c.secureCookies ? '__Host-oauth' : 'oauth');
const binderAttrs = (c: Config, maxAge: number) => `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${c.secureCookies ? '; Secure' : ''}`;
export const binderCookie = (c: Config, value: string) => `${binderCookieName(c)}=${value}; ${binderAttrs(c, 600)}`;
export const clearBinderCookie = (c: Config) => `${binderCookieName(c)}=; ${binderAttrs(c, 0)}`;
