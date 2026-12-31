import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';

const base =
  'h-12 w-full rounded-xl border bg-surface px-4 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-primary';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
}

function Wrap({ id, label, hint, error, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const describe = (id: string, error?: string | null, hint?: string) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined);

export function TextInput({ label, hint, error, className = '', ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(id, error, hint)}
        className={`${base} ${error ? 'border-danger' : 'border-line'} ${className}`}
        {...rest}
      />
    </Wrap>
  );
}

export function SelectField({ label, hint, error, className = '', children, ...rest }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(id, error, hint)}
        className={`${base} ${error ? 'border-danger' : 'border-line'} ${className}`}
        {...rest}
      >
        {children}
      </select>
    </Wrap>
  );
}
