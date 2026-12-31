import { isUuidV4, requestEnvelope } from '@adayvo/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, callOp } from './api';

const reply = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), { status: 200, ...init });

afterEach(() => vi.unstubAllGlobals());

describe('callOp', () => {
  it('posts a valid envelope to the single gateway endpoint with same-origin credentials', async () => {
    const fetchMock = vi.fn(async () => reply({ v: 1, id: 'x', ok: true, data: { pong: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(callOp('meta.ping', {})).resolves.toEqual({ pong: true });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/hello');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    const env = JSON.parse(String(init.body));
    expect(requestEnvelope.safeParse(env).success).toBe(true);
    expect(isUuidV4(env.id)).toBe(true);
    expect(Math.abs(env.ts - Date.now())).toBeLessThan(5_000);
  });

  it('uses a fresh nonce for every call', async () => {
    const nonces: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      nonces.push(JSON.parse(String(init.body)).nonce);
      return reply({ v: 1, id: 'x', ok: true, data: {} });
    }));
    await callOp('meta.ping', {});
    await callOp('meta.ping', {});
    expect(new Set(nonces).size).toBe(2);
  });

  it('sends the idempotency key only when given', async () => {
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return reply({ v: 1, id: 'x', ok: true, data: {} });
    }));
    await callOp('user.me', {});
    await callOp('user.updateProfile', { displayName: 'A' }, { idem: 'abcdefgh1234' });
    expect(bodies[0]).not.toHaveProperty('idem');
    expect(bodies[1]).toHaveProperty('idem', 'abcdefgh1234');
  });

  it('turns gateway errors into ApiError with the code', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply({ v: 1, id: 'x', ok: false, error: { code: 'rate_limited', message: 'Slow down.' } }, { status: 429 })));
    await expect(callOp('meta.ping', {})).rejects.toMatchObject({ name: 'ApiError', code: 'rate_limited', status: 429, message: 'Slow down.' });
  });

  it('reports network failures distinctly', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('failed'); }));
    const err = await callOp('meta.ping', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('network');
  });

  it('handles non-JSON error pages without crashing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>502</html>', { status: 502 })));
    await expect(callOp('meta.ping', {})).rejects.toMatchObject({ code: 'internal', status: 502 });
  });

  it('retries once with the server clock when the device clock is off', async () => {
    const serverNow = Date.now();
    const stamps: number[] = [];
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      stamps.push(JSON.parse(String(init.body)).ts);
      n++;
      const headers = { date: new Date(serverNow + 600_000).toUTCString() };
      return n === 1
        ? reply({ v: 1, id: 'x', ok: false, error: { code: 'bad_request', message: 'The request has expired.' } }, { status: 400, headers })
        : reply({ v: 1, id: 'x', ok: true, data: { pong: true } }, { headers });
    }));
    await expect(callOp('meta.ping', {})).resolves.toEqual({ pong: true });
    expect(n).toBe(2);
    expect(stamps[1]! - stamps[0]!).toBeGreaterThan(500_000);
  });
});
