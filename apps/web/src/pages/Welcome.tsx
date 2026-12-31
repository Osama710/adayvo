import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { TextInput } from '../components/ui/Field';
import { ApiError, callOp } from '../lib/api';
import { useAuth } from '../lib/auth';
import { redirectTo } from '../lib/navigation';

const RESEND_SECONDS = 30;

function explain(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'rate_limited') return 'Too many attempts. Please wait a few minutes and try again.';
    if (e.code === 'network') return e.message;
  }
  return 'Something went wrong. Please try again.';
}

function SunrisePath() {
  return (
    <svg viewBox="0 0 420 300" className="w-full max-w-md" aria-hidden="true">
      <circle cx="262" cy="168" r="74" fill="var(--color-amber)" />
      <path d="M0 214C90 196 170 232 260 206C330 186 380 190 420 180V300H0Z" fill="#1b3a2c" />
      <motion.path
        d="M64 300C118 250 258 258 226 214C200 178 286 168 340 150"
        stroke="var(--color-ivory)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="1 15"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 2.4, ease: 'easeInOut' }}
      />
    </svg>
  );
}

export default function Welcome() {
  const { setUser } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const features = useQuery({ queryKey: ['features'], queryFn: () => callOp('meta.features', {}), staleTime: 10 * 60_000, retry: false });
  const googleEnabled = features.data?.googleSignIn === true;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function startGoogle() {
    if (googleBusy) return;
    setGoogleBusy(true);
    setGoogleError(null);
    try {
      const { url } = await callOp('auth.googleStart', {});
      redirectTo(url); // the page unloads here, so the busy state is left on deliberately
    } catch (err) {
      setGoogleError(explain(err));
      setGoogleBusy(false);
    }
  }

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await callOp('auth.requestCode', { email: email.trim() });
      setStep('code');
      setCode('');
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'bad_request' ? 'Enter a valid email address.' : explain(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await callOp('auth.verifyCode', { email: email.trim(), code: value });
      // The route guard sees the signed-in user and sends them to onboarding or Today.
      setUser(res.user);
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'unauthorized' ? 'That code didn’t work. It may have expired, so request a new one.' : explain(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  function onCode(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);
    if (value.length === 6) void verify(value);
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-forest p-14 text-ivory md:flex">
        <span className="inline-flex items-center gap-2.5 text-ivory">
          <svg viewBox="0 0 64 64" fill="none" className="size-8" aria-hidden="true">
            <path d="M12 53 29 13" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
            <path d="M29 13C33 31 53 33 52 53" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
            <circle cx="34" cy="44" r="5.5" fill="var(--color-amber)" />
          </svg>
          <span className="text-[1.02rem] font-extrabold tracking-[0.16em]">ADAYVO</span>
        </span>
        <div>
          <h2 className="max-w-md text-5xl font-extrabold leading-[1.05]">Make every day count.</h2>
          <p className="mt-5 max-w-sm text-lg text-ivory/80">Small steps. Consistent progress. Everyday evolution.</p>
        </div>
        <SunrisePath />
      </section>

      <main className="flex min-h-dvh flex-col px-6 pb-10 pt-8 md:min-h-0 md:justify-center md:px-16">
        <Logo className="md:hidden" />
        <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} className="my-auto w-full max-w-sm py-10 md:mx-auto md:py-0">
          {step === 'email' ? (
            <form onSubmit={requestCode} noValidate>
              <h1 className="text-3xl font-extrabold">Sign in or create your account</h1>
              <p className="mt-3 text-muted">We’ll email you a 6-digit code. There’s no password to remember.</p>
              {googleEnabled ? (
                <>
                  <Button variant="secondary" size="lg" className="mt-8 w-full" loading={googleBusy} onClick={() => void startGoogle()}>
                    Continue with Google
                  </Button>
                  {googleError ? (
                    <p role="alert" className="mt-3 text-sm text-danger">
                      {googleError}
                    </p>
                  ) : null}
                  <div className="my-6 flex items-center gap-4 text-sm text-muted" aria-hidden="true">
                    <span className="h-px flex-1 bg-line" />
                    or use email
                    <span className="h-px flex-1 bg-line" />
                  </div>
                </>
              ) : null}
              <div className={googleEnabled ? '' : 'mt-8'}>
                <TextInput
                  label="Email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={error}
                  required
                />
              </div>
              <Button type="submit" size="lg" className="mt-6 w-full" loading={busy} disabled={email.trim().length < 3}>
                Send me a code
              </Button>
            </form>
          ) : (
            <div>
              <button type="button" onClick={() => { setStep('email'); setError(null); }} className="-ml-1 mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
                <ArrowLeft className="size-4" aria-hidden="true" /> Use a different email
              </button>
              <h1 className="text-3xl font-extrabold">Check your email</h1>
              <p className="mt-3 text-muted">
                We sent a 6-digit code to <strong className="text-ink">{email.trim()}</strong>. It expires in 10 minutes.
              </p>
              <div className="mt-8">
                <TextInput
                  label="6-digit code"
                  name="code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoFocus
                  value={code}
                  onChange={onCode}
                  error={error}
                  disabled={busy}
                  className="text-center text-2xl font-bold tracking-[0.6em]"
                />
              </div>
              <p className="mt-6 text-sm text-muted">
                Didn’t get it?{' '}
                {cooldown > 0 ? (
                  <span>You can ask for another in {cooldown}s.</span>
                ) : (
                  <button type="button" onClick={() => void requestCode()} className="font-semibold text-primary underline underline-offset-4">
                    Send a new code
                  </button>
                )}
              </p>
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
}
