import type { SqlClient } from './db/sql';

const DAY = 86_400_000;

/** Scheduled housekeeping: removes expired short-lived rows so tables stay small. */
export async function runCleanup(sql: SqlClient, now: number): Promise<void> {
  await sql.run('DELETE FROM nonces WHERE expires_at < ?', now);
  await sql.run('DELETE FROM login_codes WHERE expires_at < ?', now - DAY);
  await sql.run('DELETE FROM rate_limits WHERE window_start < ?', Math.floor((now - DAY) / 1000));
  await sql.run('DELETE FROM oauth_states WHERE expires_at < ?', now);
  await sql.run('DELETE FROM idempotency_keys WHERE expires_at < ?', now);
  await sql.run('DELETE FROM sessions WHERE absolute_expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)', now, now - 7 * DAY);
}
