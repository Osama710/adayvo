/** The ADAYVO mark: an A whose right leg is a path rising to the apex, with a low sun between the legs. */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <path d="M12 53 29 13" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M29 13C33 31 53 33 52 53" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="34" cy="44" r="5.5" fill="var(--highlight)" />
    </svg>
  );
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-primary ${className}`}>
      <LogoMark className="size-8" />
      <span className="text-[1.02rem] font-extrabold tracking-[0.16em] text-ink">ADAYVO</span>
    </span>
  );
}
