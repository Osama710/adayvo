import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { ProgressRing } from '../components/ui/ProgressRing';
import { useUser } from '../lib/auth';
import { greeting, longDate } from '../lib/format';
import { hasThemeChoice } from '../lib/theme';

const COMING = [
  { phase: 'Next', title: 'Routines and habits', body: 'Plan your day, build streaks, and reschedule without guilt.' },
  { phase: 'Then', title: 'Fitness', body: 'Workout plans, an exercise library with demonstrations, and logging.' },
  { phase: 'Then', title: 'Nutrition', body: 'Calories, protein and meals, including desi foods.' },
  { phase: 'Later', title: 'Activity, sleep and insights', body: 'Steps, recovery, and patterns across your week.' },
] as const;

export default function Today() {
  const user = useUser();
  const now = new Date();
  const steps = [
    { label: 'Add your name', done: user.displayName !== null },
    { label: 'Confirm your time zone', done: user.timeZone !== 'UTC' },
    { label: 'Choose how ADAYVO looks', done: hasThemeChoice() },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const first = user.displayName?.split(' ')[0];

  return (
    <>
      <PageHeader eyebrow={longDate(now, user.locale, user.timeZone)} title={`${greeting(now, user.timeZone)}${first ? `, ${first}` : ''}`} />

      <section aria-labelledby="start">
        <div className="flex items-center gap-5">
          <ProgressRing value={doneCount / steps.length} label={`${doneCount} of ${steps.length} setup steps done`} />
          <div>
            <h2 id="start" className="text-xl font-bold">
              {doneCount === steps.length ? 'You’re all set up' : 'Getting started'}
            </h2>
            <p className="text-muted">
              {doneCount === steps.length ? 'Tracking arrives in the next releases.' : `${doneCount} of ${steps.length} done`}
            </p>
          </div>
        </div>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {steps.map((s) => (
            <li key={s.label}>
              <Link to="/profile" className="flex items-center gap-4 py-4 hover:text-primary">
                <span className={`grid size-6 place-items-center rounded-full border-2 ${s.done ? 'border-primary bg-primary text-on-primary' : 'border-line'}`}>
                  {s.done ? <Check className="size-3.5" strokeWidth={3} aria-label="Done" /> : null}
                </span>
                <span className={`flex-1 font-semibold ${s.done ? 'text-muted line-through' : ''}`}>{s.label}</span>
                <ArrowRight className="size-4 text-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="coming" className="mt-14">
        <h2 id="coming" className="text-xl font-bold">
          What’s coming
        </h2>
        <p className="mt-1 text-muted">Your Today screen will fill with your plan, workouts, meals and progress as each part is built.</p>
        <ol className="mt-5 space-y-5">
          {COMING.map((c) => (
            <li key={c.title} className="grid grid-cols-[3.5rem_1fr] gap-3">
              <span className="pt-0.5 text-xs font-bold uppercase tracking-wider text-accent">{c.phase}</span>
              <div>
                <p className="font-semibold">{c.title}</p>
                <p className="text-sm text-muted">{c.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
