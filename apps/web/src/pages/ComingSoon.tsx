import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';

export default function ComingSoon({ icon, title, when, children }: { icon: LucideIcon; title: string; when: string; children: ReactNode }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={icon} title={`${title} is being built`}>
        {children}
      </EmptyState>
      <p className="text-sm font-semibold text-muted">{when}</p>
    </>
  );
}
