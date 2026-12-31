import type { SqlClient, SqlValue } from './db/sql';

export interface UserRow {
  id: number;
  public_id: string;
  email: string;
  email_verified_at: number | null;
  display_name: string | null;
  time_zone: string;
  locale: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}
export interface SessionRow {
  id: number;
  public_id: string;
  user_id: number;
  created_at: number;
  last_used_at: number;
  expires_at: number;
  absolute_expires_at: number;
  revoked_at: number | null;
  user_agent: string | null;
}
export interface LoginCodeRow {
  id: number;
  email: string;
  code_hash: string;
  attempts: number;
}

export const usersRepo = {
  byEmail: (sql: SqlClient, email: string) =>
    sql.first<UserRow>('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL', email),
  byId: (sql: SqlClient, id: number) =>
    sql.first<UserRow>('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL', id),
  async create(sql: SqlClient, p: { publicId: string; email: string; now: number; displayName?: string | null }): Promise<UserRow> {
    await sql.run(
      'INSERT INTO users (public_id, email, email_verified_at, display_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      p.publicId, p.email, p.now, p.displayName ?? null, p.now, p.now,
    );
    const row = await usersRepo.byEmail(sql, p.email);
    if (!row) throw new Error('user insert failed');
    return row;
  },
  markVerified: (sql: SqlClient, id: number, now: number) =>
    sql.run('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?', now, now, id),
  /** Column names below are fixed literals; only values come from the caller, always bound as parameters. */
  async updateProfile(
    sql: SqlClient,
    id: number,
    now: number,
    patch: { displayName?: string | null | undefined; timeZone?: string | undefined; locale?: string | undefined },
  ) {
    const sets = ['updated_at = ?'];
    const vals: SqlValue[] = [now];
    if (patch.displayName !== undefined) { sets.push('display_name = ?'); vals.push(patch.displayName); }
    if (patch.timeZone !== undefined) { sets.push('time_zone = ?'); vals.push(patch.timeZone); }
    if (patch.locale !== undefined) { sets.push('locale = ?'); vals.push(patch.locale); }
    await sql.run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, ...vals, id);
  },
};

export const identitiesRepo = {
  find: (sql: SqlClient, provider: 'email_code' | 'google', subject: string) =>
    sql.first<{ user_id: number }>('SELECT user_id FROM auth_identities WHERE provider = ? AND provider_subject = ?', provider, subject),
  add: (sql: SqlClient, p: { publicId: string; userId: number; provider: 'email_code' | 'google'; subject: string; now: number }) =>
    sql.run(
      'INSERT INTO auth_identities (public_id, user_id, provider, provider_subject, created_at) VALUES (?, ?, ?, ?, ?)',
      p.publicId, p.userId, p.provider, p.subject, p.now,
    ),
};

export const sessionsRepo = {
  create: (sql: SqlClient, p: { publicId: string; userId: number; tokenHash: string; now: number; expiresAt: number; absoluteExpiresAt: number; userAgent: string | null }) =>
    sql.run(
      `INSERT INTO sessions (public_id, user_id, token_hash, created_at, last_used_at, expires_at, absolute_expires_at, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      p.publicId, p.userId, p.tokenHash, p.now, p.now, p.expiresAt, p.absoluteExpiresAt, p.userAgent,
    ),
  byTokenHash: (sql: SqlClient, tokenHash: string, now: number) =>
    sql.first<SessionRow>(
      `SELECT * FROM sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ? AND absolute_expires_at > ?`,
      tokenHash, now, now,
    ),
  touch: (sql: SqlClient, id: number, now: number, expiresAt: number) =>
    sql.run('UPDATE sessions SET last_used_at = ?, expires_at = ? WHERE id = ?', now, expiresAt, id),
  listActive: (sql: SqlClient, userId: number, now: number) =>
    sql.all<SessionRow>(
      'SELECT * FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? AND absolute_expires_at > ? ORDER BY last_used_at DESC',
      userId, now, now,
    ),
  /** Ownership is part of the WHERE clause: another user's UUID simply matches nothing. */
  revokeOwned: (sql: SqlClient, publicId: string, userId: number, now: number) =>
    sql.run('UPDATE sessions SET revoked_at = ? WHERE public_id = ? AND user_id = ? AND revoked_at IS NULL', now, publicId, userId),
  revokeAllForUser: (sql: SqlClient, userId: number, now: number) =>
    sql.run('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', now, userId),
  revokeById: (sql: SqlClient, id: number, now: number) =>
    sql.run('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL', now, id),
};

export const codesRepo = {
  invalidateForEmail: (sql: SqlClient, email: string, now: number) =>
    sql.run('UPDATE login_codes SET consumed_at = ? WHERE email = ? AND consumed_at IS NULL', now, email),
  insert: (sql: SqlClient, p: { email: string; codeHash: string; now: number; expiresAt: number }) =>
    sql.run('INSERT INTO login_codes (email, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?)', p.email, p.codeHash, p.now, p.expiresAt),
  latestActive: (sql: SqlClient, email: string, now: number) =>
    sql.first<LoginCodeRow>(
      'SELECT id, email, code_hash, attempts FROM login_codes WHERE email = ? AND consumed_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1',
      email, now,
    ),
  bumpAttempts: (sql: SqlClient, id: number) => sql.run('UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?', id),
  /** Returns true only for the single caller that actually consumed the code. */
  async consume(sql: SqlClient, id: number, now: number) {
    return (await sql.run('UPDATE login_codes SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL', now, id)).changes === 1;
  },
};

export const auditRepo = {
  log: (sql: SqlClient, p: { publicId: string; userId: number | null; event: string; ipHash: string; now: number; detail?: string }) =>
    sql.run(
      'INSERT INTO audit_events (public_id, user_id, event, ip_hash, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      p.publicId, p.userId, p.event, p.ipHash, p.detail ?? null, p.now,
    ),
};

export const noncesRepo = {
  /** True if the nonce was unused (and is now claimed). */
  async claim(sql: SqlClient, nonceHash: string, expiresAt: number) {
    return (await sql.run('INSERT OR IGNORE INTO nonces (nonce_hash, expires_at) VALUES (?, ?)', nonceHash, expiresAt)).changes === 1;
  },
};

export const rateRepo = {
  /** Increments and returns the count for the current fixed window. */
  async hit(sql: SqlClient, bucket: string, windowSec: number, now: number): Promise<number> {
    const windowStart = Math.floor(now / 1000 / windowSec) * windowSec;
    const row = await sql.first<{ count: number }>(
      `INSERT INTO rate_limits (bucket, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT (bucket, window_start) DO UPDATE SET count = count + 1 RETURNING count`,
      bucket, windowStart,
    );
    return row?.count ?? 1;
  },
};

export const idempotencyRepo = {
  async get(sql: SqlClient, scope: string, key: string, now: number) {
    const row = await sql.first<{ response: string }>(
      'SELECT response FROM idempotency_keys WHERE scope = ? AND key = ? AND expires_at > ?', scope, key, now,
    );
    return row ? (JSON.parse(row.response) as unknown) : null;
  },
  put: (sql: SqlClient, scope: string, key: string, data: unknown, expiresAt: number) =>
    sql.run('INSERT OR IGNORE INTO idempotency_keys (scope, key, response, expires_at) VALUES (?, ?, ?, ?)', scope, key, JSON.stringify(data), expiresAt),
};

export interface OauthStateRow {
  binder_hash: string;
  nonce: string;
  code_verifier: string;
}
export const oauthRepo = {
  create: (sql: SqlClient, p: { stateHash: string; binderHash: string; nonce: string; codeVerifier: string; now: number; expiresAt: number }) =>
    sql.run(
      'INSERT INTO oauth_states (state_hash, binder_hash, nonce, code_verifier, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      p.stateHash, p.binderHash, p.nonce, p.codeVerifier, p.now, p.expiresAt,
    ),
  /** Deletes and returns the row in one step, so a state can be used at most once. */
  consume: (sql: SqlClient, stateHash: string, now: number) =>
    sql.first<OauthStateRow>('DELETE FROM oauth_states WHERE state_hash = ? AND expires_at > ? RETURNING binder_hash, nonce, code_verifier', stateHash, now),
};
