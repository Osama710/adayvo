import { Dumbbell, ListChecks, Salad, TrendingUp } from 'lucide-react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { Logo } from './components/Logo';
import { Button } from './components/ui/Button';
import { Skeleton } from './components/ui/Skeleton';
import { postSignInPath, useAuth } from './lib/auth';
import ComingSoon from './pages/ComingSoon';
import GoogleCallback from './pages/GoogleCallback';
import Onboarding from './pages/Onboarding';
import Settings from './pages/Settings';
import Today from './pages/Today';
import Welcome from './pages/Welcome';

function Splash() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6" aria-busy="true" aria-label="Loading">
      <Logo />
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-24" />
    </div>
  );
}

function RequireAuth() {
  const { status, retry } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'error') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
        <Logo />
        <h1 className="text-2xl font-extrabold">We couldn’t reach ADAYVO</h1>
        <p className="text-muted">Check your connection and try again.</p>
        <Button onClick={retry} className="self-start">
          Try again
        </Button>
      </div>
    );
  }
  if (status === 'anon') return <Navigate to="/welcome" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

function GuestOnly() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Splash />;
  if (status === 'authed' && user) return <Navigate to={postSignInPath(user)} replace />;
  return <Welcome />;
}

export function App() {
  return (
    <Routes>
      <Route path="/welcome" element={<GuestOnly />} />
      <Route path="/auth/google/callback" element={<GoogleCallback />} />
      <Route element={<RequireAuth />}>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route element={<AppShell />}>
          <Route path="/today" element={<Today />} />
          <Route path="/routine" element={<ComingSoon icon={ListChecks} title="Routine" when="Planned for the next release.">Daily and weekly routines, habits and flexible reminders, with no guilt when a day slips.</ComingSoon>} />
          <Route path="/fitness" element={<ComingSoon icon={Dumbbell} title="Fitness" when="Planned after routines.">Workout plans, an exercise library with demonstrations, and logging with progress over time.</ComingSoon>} />
          <Route path="/nutrition" element={<ComingSoon icon={Salad} title="Nutrition" when="Planned after fitness.">Calories, protein and meals, with desi foods and editable portions.</ComingSoon>} />
          <Route path="/insights" element={<ComingSoon icon={TrendingUp} title="Insights" when="Planned once there is data to learn from.">Trends and patterns across sleep, energy, workouts and consistency.</ComingSoon>} />
          <Route path="/profile" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/today" replace />} />
    </Routes>
  );
}
