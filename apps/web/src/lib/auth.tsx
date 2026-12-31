import type { UserDto } from '@adayvo/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { ApiError, callOp } from './api';

type Status = 'loading' | 'authed' | 'anon' | 'error';
interface AuthState {
  status: Status;
  user: UserDto | null;
  setUser: (user: UserDto) => void;
  signOut: () => Promise<void>;
  retry: () => void;
}
const Ctx = createContext<AuthState | null>(null);

const ONBOARDED_KEY = 'adayvo-onboarded';
export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    /* storage unavailable: onboarding may be offered again, which is harmless */
  }
}
/** Where to go right after signing in: onboarding once per device for people without a name, otherwise Today. */
export function postSignInPath(user: UserDto): string {
  try {
    if (!user.displayName && localStorage.getItem(ONBOARDED_KEY) === null) return '/onboarding';
  } catch {
    /* ignore */
  }
  return '/today';
}
const ME = ['me'] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ME,
    queryFn: async (): Promise<UserDto | null> => {
      try {
        return (await callOp('user.me', {})).user;
      } catch (e) {
        if (e instanceof ApiError && e.code === 'unauthorized') return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  const setUser = useCallback((user: UserDto) => qc.setQueryData(ME, user), [qc]);
  const signOut = useCallback(async () => {
    try {
      await callOp('auth.logout', {});
    } finally {
      // Update the live "me" query in place (clearing the whole cache would orphan its observers),
      // then drop everything else that belonged to the signed-out person.
      qc.setQueryData(ME, null);
      qc.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] });
    }
  }, [qc]);
  const retry = useCallback(() => void q.refetch(), [q]);

  const value = useMemo<AuthState>(() => {
    const status: Status = q.isPending ? 'loading' : q.isError ? 'error' : q.data ? 'authed' : 'anon';
    return { status, user: q.data ?? null, setUser, signOut, retry };
  }, [q.isPending, q.isError, q.data, setUser, signOut, retry]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}

/** For screens that only render when signed in. */
export function useUser(): UserDto {
  const { user } = useAuth();
  if (!user) throw new Error('useUser requires a signed-in user');
  return user;
}
