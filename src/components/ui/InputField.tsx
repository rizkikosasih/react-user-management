import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode, Ref } from 'react';

export interface InputFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

export interface FieldControlAriaProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby'?: string;
  borderClass: string;
}

export interface FieldShellProps {
  id?: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  containerClassName?: string;
  children: (controlProps: FieldControlAriaProps) => ReactNode;
}

function FieldFooter({
  controlId,
  hint,
  error
}: {
  controlId: string;
  hint?: string;
  error?: string;
}) {
  if (!hint && !error) {
    return null;
  }
  return (
    <div className="mt-1.5 space-y-1">
      {hint ? (
        <p id={`${controlId}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${controlId}-error`} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FieldShell(props: FieldShellProps) {
  const { id, label, required, hint, error, containerClassName = '', children } = props;
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const describedByIds = [
    hint ? `${controlId}-hint` : '',
    error ? `${controlId}-error` : ''
  ].filter(Boolean);
  const borderClass = error
    ? 'border-danger focus-visible:outline-danger'
    : 'border-border-strong hover:border-ink-muted focus-visible:outline-accent';

  return (
    <div className={containerClassName}>
      <label htmlFor={controlId} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-0.5 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children({
        id: controlId,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedByIds.length > 0 ? describedByIds.join(' ') : undefined,
        borderClass
      })}
      <FieldFooter controlId={controlId} hint={hint} error={error} />
    </div>
  );
}

const INPUT_BASE =
  'w-full min-h-11 sm:min-h-10 rounded-md border bg-surface px-3 py-2 text-sm text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed';

export function InputField(props: InputFieldProps) {
  const {
    label,
    error,
    hint,
    id,
    required,
    containerClassName,
    className = '',
    ref,
    ...rest
  } = props;

  return (
    <FieldShell
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      containerClassName={containerClassName}
    >
      {({ borderClass, ...ariaProps }) => (
        <input
          ref={ref}
          required={required}
          className={[INPUT_BASE, borderClass, className].filter(Boolean).join(' ')}
          {...ariaProps}
          {...rest}
        />
      )}
    </FieldShell>
  );
}
