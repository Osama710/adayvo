import type { UserDto } from '@adayvo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { SelectField, TextInput } from '../components/ui/Field';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { ApiError, callOp, newIdempotencyKey } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';
import { LOCALES, describeDevice, relativeTime, timeZoneOptions } from '../lib/format';
import { useThemePref, type ThemePref } from '../lib/theme';

const THEMES: readonly { value: ThemePref; label: string; Icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line py-8 first:border-t-0 first:pt-0">
      <h2 id={id} className="mb-5 text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ProfileForm({ user }: { user: UserDto }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.displayName ?? '');
  const [timeZone, setTimeZone] = useState(user.timeZone);
  const [locale, setLocale] = useState(user.locale);
  const zones = useMemo(() => timeZoneOptions(user.timeZone), [user.timeZone]);
  const locales = LOCALES.some((l) => l.value === user.locale) ? LOCALES : [...LOCALES, { value: user.locale, label: user.locale }];

  const patch: { displayName?: string; timeZone?: string; locale?: string } = {};
  if (name.trim() && name.trim() !== (user.displayName ?? '')) patch.displayName = name.trim();
  if (timeZone !== user.timeZone) patch.timeZone = timeZone;
  if (locale !== user.locale) patch.locale = locale;
  const dirty = Object.keys(patch).length > 0;

  const save = useMutation({
    mutationFn: async () => (await callOp('user.updateProfile', patch, { idem: newIdempotencyKey() })).user,
    onSuccess: (updated) => {
      setUser(updated);
      toast('Saved');
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : 'Could not save. Please try again.', 'error'),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (dirty) save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-5">
      <TextInput label="Name" name="name" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      <div>
        <p className="mb-1.5 text-sm font-semibold">Email</p>
        <p className="text-muted">{user.email}</p>
      </div>
      <SelectField label="Time zone" name="timeZone" value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
        {zones.map((z) => (
          <option key={z} value={z}>
            {z.replaceAll('_', ' ')}
          </option>
        ))}
      </SelectField>
      <SelectField label="Language" name="locale" value={locale} onChange={(e) => setLocale(e.target.value)}>
        {locales.map((l) => (
          <option key={l.value} value={l.value}>
            {l.label}
          </option>
        ))}
      </SelectField>
      <Button type="submit" loading={save.isPending} disabled={!dirty}>
        Save changes
      </Button>
    </form>
  );
}

function Appearance() {
  const [pref, choose] = useThemePref();
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full border border-line p-1">
      {THEMES.map(({ value, label, Icon }) => {
        const active = pref === value;
        return (
          <button key={value} type="button" role="radio" aria-checked={active} onClick={() => choose(value)} className="relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold">
            {active ? <motion.span layoutId="theme-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 460, damping: 36 }} /> : null}
            <span className={`relative flex items-center gap-2 ${active ? 'text-on-primary' : 'text-muted'}`}>
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Devices() {
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({ queryKey: ['sessions'], queryFn: async () => (await callOp('session.list', {})).sessions });
  const revoke = useMutation({
    mutationFn: (sessionId: string) => callOp('session.revoke', { sessionId }),
    onSuccess: () => {
      toast('Device signed out');
      return qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: () => toast('Could not sign that device out.', 'error'),
  });

  if (list.isPending) return <Skeleton className="h-20 max-w-md" />;
  if (list.isError) return <p className="text-muted">Couldn’t load your devices. Try again in a moment.</p>;
  return (
    <ul className="max-w-md divide-y divide-line border-y border-line">
      {list.data.map((s) => (
        <li key={s.id} className="flex items-center gap-4 py-4">
          <div className="flex-1">
            <p className="font-semibold">
              {describeDevice(s.device)}
              {s.current ? <span className="ml-2 rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-primary">This device</span> : null}
            </p>
            <p className="text-sm text-muted">Active {relativeTime(s.lastUsedAt)}</p>
          </div>
          {s.current ? null : (
            <Button variant="secondary" onClick={() => revoke.mutate(s.id)} disabled={revoke.isPending}>
              Sign out
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Settings() {
  const user = useUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    try {
      await signOut();
    } finally {
      navigate('/welcome', { replace: true });
    }
  }

  return (
    <>
      <PageHeader title="Profile" />
      <Section id="profile" title="About you">
        <ProfileForm user={user} />
      </Section>
      <Section id="appearance" title="Appearance">
        <Appearance />
      </Section>
      <Section id="devices" title="Signed-in devices">
        <Devices />
      </Section>
      <Section id="account" title="Account">
        <Button variant="secondary" onClick={() => void leave()} loading={leaving}>
          Sign out
        </Button>
      </Section>
    </>
  );
}
