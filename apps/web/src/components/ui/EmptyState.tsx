import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <span className="grid size-12 place-items-center rounded-2xl bg-soft text-primary">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-1.5 max-w-md text-muted">{children}</p>
      </div>
      {action}
    </div>
  );
}
