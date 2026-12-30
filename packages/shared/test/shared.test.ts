import { describe, expect, it } from 'vitest';
import { isUuidV4, opSchemas, requestEnvelope } from '../src';

const base = () => ({
  v: 1,
  id: crypto.randomUUID(),
  op: 'meta.ping',
  ts: Date.now(),
  nonce: 'abcdefghijklmnop1234',
  payload: {},
});

describe('uuid', () => {
  it('accepts v4 and rejects everything else', () => {
    expect(isUuidV4(crypto.randomUUID())).toBe(true);
    expect(isUuidV4('1')).toBe(false);
    expect(isUuidV4(42)).toBe(false);
    expect(isUuidV4('6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe(false); // v1
    expect(isUuidV4("550e8400-e29b-41d4-a716-446655440000' OR 1=1")).toBe(false);
  });
});

describe('envelope', () => {
  it('accepts a valid envelope', () => {
    expect(requestEnvelope.safeParse(base()).success).toBe(true);
  });
  it('rejects unknown fields and bad versions', () => {
    expect(requestEnvelope.safeParse({ ...base(), admin: true }).success).toBe(false);
    expect(requestEnvelope.safeParse({ ...base(), v: 2 }).success).toBe(false);
  });
  it('rejects short nonces and malformed ops', () => {
    expect(requestEnvelope.safeParse({ ...base(), nonce: 'short' }).success).toBe(false);
    expect(requestEnvelope.safeParse({ ...base(), op: '../../etc' }).success).toBe(false);
  });
});

describe('op payloads', () => {
  it('normalises email and rejects extra fields', () => {
    const ok = opSchemas['auth.requestCode'].parse({ email: '  Me@Example.COM ' });
    expect(ok.email).toBe('me@example.com');
    expect(opSchemas['auth.requestCode'].safeParse({ email: 'a@b.co', role: 'admin' }).success).toBe(false);
  });
  it('validates time zones and empty updates', () => {
    expect(opSchemas['user.updateProfile'].safeParse({ timeZone: 'Asia/Karachi' }).success).toBe(true);
    expect(opSchemas['user.updateProfile'].safeParse({ timeZone: 'Mars/Base' }).success).toBe(false);
    expect(opSchemas['user.updateProfile'].safeParse({}).success).toBe(false);
  });
});
