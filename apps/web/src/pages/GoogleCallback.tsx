import { LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { buttonClass } from '../components/ui/Button';
import { ApiError, callOp } from '../lib/api';
import { postSignInPath, useAuth } from '../lib/auth';

/** Where Google sends the browser back to. Hands the one-time code to the server, then moves on. */
export default function GoogleCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return; // React StrictMode runs effects twice in development; the code works once
    started.current = true;
    const code = params.get('code');
    const state = params.get('state');
    const googleError = params.get('error');
    // Remove the one-time values from the address bar and history straight away.
    navigate('/auth/google/callback', { replace: true });

    if (googleError) {
      setError(googleError === 'access_denied' ? 'Google sign-in was cancelled.' : 'Google could not sign you in.');
      return;
    }
    if (!code || !state) {
      navigate('/welcome', { replace: true });
      return;
    }
    void (async () => {
      try {
        const res = await callOp('auth.googleCallback', { code, state });
        setUser(res.user);
        navigate(postSignInPath(res.user), { replace: true });
      } catch (e) {
        setError(e instanceof ApiError && e.code === 'unauthorized' ? 'Google sign-in didn’t work. Please try again.' : e instanceof ApiError && e.code === 'network' ? e.message : 'Something went wrong. Please try again.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on arrival
  }, []);

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <Logo />
      {error ? (
        <>
          <h1 className="text-2xl font-extrabold">We couldn’t sign you in</h1>
          <p role="alert" className="text-muted">
            {error}
          </p>
          <Link to="/welcome" className={`${buttonClass('primary', 'lg')} self-start`}>
            Back to sign in
          </Link>
        </>
      ) : (
        <p role="status" className="flex items-center gap-3 text-lg font-semibold">
          <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
          Signing you in…
        </p>
      )}
    </div>
  );
}
