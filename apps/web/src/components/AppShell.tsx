import { ListChecks, Dumbbell, Salad, Sun, TrendingUp, UserRound, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useUser } from '../lib/auth';
import { Logo } from './Logo';

interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  mobile: boolean;
}
const NAV: readonly NavItem[] = [
  { to: '/today', label: 'Today', Icon: Sun, mobile: true },
  { to: '/routine', label: 'Routine', Icon: ListChecks, mobile: true },
  { to: '/fitness', label: 'Fitness', Icon: Dumbbell, mobile: true },
  { to: '/nutrition', label: 'Nutrition', Icon: Salad, mobile: true },
  { to: '/insights', label: 'Insights', Icon: TrendingUp, mobile: false },
  { to: '/profile', label: 'Profile', Icon: UserRound, mobile: true },
];

export function AppShell() {
  const user = useUser();
  const location = useLocation();
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line px-5 py-7 md:flex">
        <Logo className="px-2" />
        <nav aria-label="Main" className="mt-10 flex flex-col gap-1">
          {NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className="relative rounded-xl px-3 py-2.5 text-[0.95rem] font-semibold">
              {({ isActive }) => (
                <>
                  {isActive ? <motion.span layoutId="nav-side" className="absolute inset-0 rounded-xl bg-soft" transition={{ type: 'spring', stiffness: 420, damping: 36 }} /> : null}
                  <span className={`relative flex items-center gap-3 ${isActive ? 'text-primary' : 'text-muted hover:text-ink'}`}>
                    <Icon className="size-5" aria-hidden="true" />
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto truncate px-2 text-sm text-muted" title={user.email}>
          {user.displayName ?? user.email}
        </div>
      </aside>

      <main className="mx-auto max-w-3xl px-5 pb-32 pt-8 md:ml-64 md:max-w-none md:px-12 md:pb-16 md:pt-12">
        <div className="mx-auto max-w-2xl">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, ease: 'easeOut' }}>
            <Outlet />
          </motion.div>
        </div>
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="mx-auto flex max-w-md justify-between px-2">
          {NAV.filter((n) => n.mobile).map(({ to, label, Icon }) => (
            <li key={to} className="flex-1">
              <NavLink to={to} className="relative flex flex-col items-center gap-0.5 py-2.5 text-[0.7rem] font-semibold">
                {({ isActive }) => (
                  <>
                    {isActive ? <motion.span layoutId="nav-bottom" className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 420, damping: 36 }} /> : null}
                    <Icon className={`size-[1.35rem] ${isActive ? 'text-primary' : 'text-muted'}`} aria-hidden="true" />
                    <span className={isActive ? 'text-primary' : 'text-muted'}>{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
