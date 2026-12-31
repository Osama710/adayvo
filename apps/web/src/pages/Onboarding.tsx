import { useMutation } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { SelectField, TextInput } from '../components/ui/Field';
import { ApiError, callOp, newIdempotencyKey } from '../lib/api';
import { markOnboarded, useAuth, useUser } from '../lib/auth';
import { timeZoneOptions } from '../lib/format';

export default function Onboarding() {
  const user = useUser();
  const { setUser } = useAuth();
  const navigate = useNavigate();
  useEffect(() => markOnboarded(), []);
  const detected = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);
  const [name, setName] = useState(user.displayName ?? '');
  const [timeZone, setTimeZone] = useState(user.timeZone !== 'UTC' ? user.timeZone : detected);
  const zones = useMemo(() => timeZoneOptions(timeZone), [timeZone]);

  const save = useMutation({
    mutationFn: async () => {
      const patch: { displayName?: string; timeZone?: string } = {};
      if (name.trim() && name.trim() !== user.displayName) patch.displayName = name.trim();
      if (timeZone !== user.timeZone) patch.timeZone = timeZone;
      if (Object.keys(patch).length === 0) return null;
      return (await callOp('user.updateProfile', patch, { idem: newIdempotencyKey() })).user;
    },
    onSuccess: (updated) => {
      if (updated) setUser(updated);
      navigate('/today', { replace: true });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-8">
      <Logo />
      <form onSubmit={onSubmit} className="my-auto py-10">
        <h1 className="text-3xl font-extrabold">Let’s set up the basics</h1>
        <p className="mt-3 text-muted">Two quick things so ADAYVO can greet you properly and know when your day starts. You can change both later.</p>
        <div className="mt-8 space-y-5">
          <TextInput label="What should we call you?" hint="Optional" name="name" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <SelectField label="Time zone" name="timeZone" value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replaceAll('_', ' ')}
              </option>
            ))}
          </SelectField>
        </div>
        {save.isError ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {save.error instanceof ApiError ? save.error.message : 'Could not save. Please try again.'}
          </p>
        ) : null}
        <div className="mt-8 flex flex-col gap-3">
          <Button type="submit" size="lg" loading={save.isPending}>
            Continue
          </Button>
          <Button variant="ghost" onClick={() => navigate('/today', { replace: true })} disabled={save.isPending}>
            Skip for now
          </Button>
        </div>
      </form>
    </div>
  );
}
