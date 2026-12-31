import { motion } from 'motion/react';

/** Circular progress, `value` from 0 to 1. Draws in on mount. */
export function ProgressRing({ value, size = 64, label }: { value: number; size?: number; label: string }) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={stroke}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: clamped }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </svg>
  );
}
