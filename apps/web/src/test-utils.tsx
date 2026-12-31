import type { SessionDto, UserDto } from '@adayvo/shared';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { App } from './App';
import { Providers } from './providers';

export const makeUser = (over: Partial<UserDto> = {}): UserDto => ({
  id: crypto.randomUUID(),
  email: 'me@example.com',
  displayName: null,
  timeZone: 'UTC',
  locale: 'en',
  emailVerified: true,
  createdAt: new Date('2026-01-01').toISOString(),
  ...over,
});

interface Call {
  op: string;
  payload: Record<string, unknown>;
}

/** Stands in for /api/hello: same envelope in, same envelope out. */
export function fakeGateway(initialUser: UserDto | null = null, code = '123456', opts: { google?: boolean } = {}) {
  const state = {
    user: initialUser,
    calls: [] as Call[],
    sessions: [
      { id: crypto.randomUUID(), current: true, createdAt: new Date().toISOString(), lastUsedAt: new Date().toISOString(), device: 'Mozilla/5.0 (Macintosh; Mac OS X) Chrome/120.0 Safari/537.36' },
      { id: crypto.randomUUID(), current: false, createdAt: new Date().toISOString(), lastUsedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(), device: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17) Safari/604.1' },
    ] as SessionDto[],
  };

  const handler = async (_url: unknown, init?: RequestInit): Promise<Response> => {
    const env = JSON.parse(String(init?.body)) as { id: string; op: string; payload: Record<string, unknown> };
    state.calls.push({ op: env.op, payload: env.payload });
    const ok = (data: unknown) => new Response(JSON.stringify({ v: 1, id: env.id, ok: true, data }), { status: 200 });
    const err = (c: string, status: number, message = c) => new Response(JSON.stringify({ v: 1, id: env.id, ok: false, error: { code: c, message } }), { status });

    switch (env.op) {
      case 'meta.features':
        return ok({ googleSignIn: opts.google === true });
      case 'auth.googleStart':
        return ok({ url: 'https://accounts.google.com/o/oauth2/v2/auth?state=abc' });
      case 'auth.googleCallback':
        if (env.payload.code !== 'goodcodegoodcode') return err('unauthorized', 401, 'Google sign-in failed. Please try again.');
        state.user = makeUser({ email: 'osama@example.com', displayName: 'Osama Khan' });
        return ok({ user: state.user, isNewUser: true });
      case 'user.me':
        return state.user ? ok({ user: state.user }) : err('unauthorized', 401);
      case 'auth.requestCode':
        return ok({ sent: true });
      case 'auth.verifyCode':
        if (env.payload.code !== code) return err('unauthorized', 401, 'Invalid or expired code.');
        state.user = makeUser({ email: String(env.payload.email) });
        return ok({ user: state.user, isNewUser: true });
      case 'user.updateProfile':
        if (!state.user) return err('unauthorized', 401);
        state.user = { ...state.user, ...env.payload } as UserDto;
        return ok({ user: state.user });
      case 'session.list':
        return ok({ sessions: state.sessions });
      case 'session.revoke':
        state.sessions = state.sessions.filter((s) => s.id !== env.payload.sessionId);
        return ok({ revoked: true });
      case 'auth.logout':
        state.user = null;
        return ok({ loggedOut: true });
      default:
        return err('bad_request', 400);
    }
  };
  vi.stubGlobal('fetch', vi.fn(handler));
  return state;
}

export function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Providers>
        <App />
      </Providers>
    </MemoryRouter>,
  );
}
