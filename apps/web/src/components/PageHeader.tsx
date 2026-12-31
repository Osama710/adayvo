export function PageHeader({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <header className="mb-8">
      {eyebrow ? <p className="text-sm font-semibold text-muted">{eyebrow}</p> : null}
      <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">{title}</h1>
    </header>
  );
}
