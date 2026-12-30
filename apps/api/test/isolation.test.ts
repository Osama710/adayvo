import { describe, expect, it } from 'vitest';
import { isUuidV4 } from '@adayvo/shared';
import { createTestApp } from './helpers';

describe('cross-user isolation', () => {
  it('user B cannot see or revoke user A sessions, even with a valid session UUID', async () => {
    const app = createTestApp();
    const a = await app.signIn('a@example.com', '203.0.113.1');
    const b = await app.signIn('b@example.com', '203.0.113.2');

    const aSessions = (await app.call('session.list', {}, { cookie: a.cookie })).body.data.sessions;
    const bSessions = (await app.call('session.list', {}, { cookie: b.cookie })).body.data.sessions;
    expect(aSessions).toHaveLength(1);
    expect(bSessions).toHaveLength(1);
    expect(aSessions[0].id).not.toBe(bSessions[0].id);

    const attack = await app.call('session.revoke', { sessionId: aSessions[0].id }, { cookie: b.cookie });
    expect(attack.status).toBe(404);
    expect(attack.body.error.code).toBe('not_found');

    // A is untouched, and the response for a foreign UUID looks identical to an unknown UUID.
    expect((await app.call('user.me', {}, { cookie: a.cookie })).status).toBe(200);
    const unknown = await app.call('session.revoke', { sessionId: crypto.randomUUID() }, { cookie: b.cookie });
    expect(unknown.body.error).toEqual(attack.body.error);
  });

  it('a user can revoke their own other session and the current one', async () => {
    const app = createTestApp();
    const first = await app.signIn('a@example.com');
    const second = await app.signIn('a@example.com');
    const list = (await app.call('session.list', {}, { cookie: second.cookie })).body.data.sessions;
    expect(list).toHaveLength(2);
    const other = list.find((s: any) => !s.current);
    expect((await app.call('session.revoke', { sessionId: other.id }, { cookie: second.cookie })).status).toBe(200);
    expect((await app.call('user.me', {}, { cookie: first.cookie })).status).toBe(401);
    const current = (await app.call('session.list', {}, { cookie: second.cookie })).body.data.sessions[0];
    const gone = await app.call('session.revoke', { sessionId: current.id }, { cookie: second.cookie });
    expect(gone.cookies[0]).toMatch(/Max-Age=0/);
  });

  it('rejects malformed identifiers before they reach the database', async () => {
    const app = createTestApp();
    const { cookie } = await app.signIn('a@example.com');
    for (const sessionId of ['1', '2', '6ba7b810-9dad-11d1-80b4-00c04fd430c8', "x' OR '1'='1", 42]) {
      expect((await app.call('session.revoke', { sessionId }, { cookie })).body.error.code).toBe('bad_request');
    }
  });
});

describe('public identifiers', () => {
  it('never exposes sequential or internal numeric ids in any response', async () => {
    const app = createTestApp();
    const a = await app.signIn('a@example.com');
    await app.signIn('b@example.com');
    await app.call('user.updateProfile', { displayName: 'A' }, { cookie: a.cookie });
    await app.call('session.list', {}, { cookie: a.cookie });
    await app.call('user.me', {}, { cookie: a.cookie });

    for (const text of app.responses) {
      // any key named id / *Id holding a bare number would be an internal id leaking
      expect(text).not.toMatch(/"(?:id|[A-Za-z]+Id|[a-z_]+_id)"\s*:\s*\d/);
      for (const m of text.matchAll(/"(?:id|sessionId)"\s*:\s*"([^"]+)"/g)) expect(isUuidV4(m[1])).toBe(true);
    }
  });

  it('generates distinct UUIDv4 public ids for users and sessions', async () => {
    const app = createTestApp();
    const a = await app.signIn('a@example.com');
    const b = await app.signIn('b@example.com');
    const ids = [a.res.body.data.user.id, b.res.body.data.user.id];
    expect(new Set(ids).size).toBe(2);
    ids.forEach((id) => expect(isUuidV4(id)).toBe(true));
  });
});

describe('audit trail', () => {
  it('records sign-in, failure, and logout without secrets', async () => {
    const app = createTestApp();
    await app.call('auth.requestCode', { email: 'a@example.com' });
    await app.call('auth.verifyCode', { email: 'a@example.com', code: '999999' });
    const { cookie } = await app.signIn('a@example.com');
    await app.call('auth.logout', {}, { cookie });
    const events = (await app.sql.all<{ event: string; ip_hash: string }>('SELECT event, ip_hash FROM audit_events ORDER BY id')).map((e) => e.event);
    expect(events).toEqual(['auth.login.failed', 'auth.login.success', 'auth.logout']);
    const row = await app.sql.first<{ ip_hash: string }>('SELECT ip_hash FROM audit_events');
    expect(row!.ip_hash).not.toContain('203.0.113.5');
  });
});
