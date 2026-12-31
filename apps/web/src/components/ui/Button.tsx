import { LoaderCircle } from 'lucide-react';
import { motion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:opacity-90',
  secondary: 'border border-line bg-surface text-ink hover:bg-sunken',
  ghost: 'text-ink hover:bg-sunken',
  danger: 'border border-danger/40 text-danger hover:bg-danger/10',
};

/** Class string so links can look like buttons too. */
export const buttonClass = (variant: Variant = 'primary', size: Size = 'md') =>
  `inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-50 ${
    size === 'lg' ? 'h-13 px-7 text-base' : 'h-11 px-5 text-sm'
  } ${VARIANT[variant]}`;

interface Props extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

export function Button({ variant, size, loading, children, disabled, className = '', type = 'button', ...rest }: Props) {
  const inactive = Boolean(disabled || loading);
  return (
    <motion.button
      type={type}
      whileTap={inactive ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      className={`${buttonClass(variant, size)} ${className}`}
      disabled={inactive}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </motion.button>
  );
}
