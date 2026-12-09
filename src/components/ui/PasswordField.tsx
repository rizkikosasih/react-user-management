import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import type { InputHTMLAttributes, Ref } from 'react';
import { FieldShell } from './InputField';
import type { FieldControlAriaProps } from './InputField';

export interface PasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size'
> {
  label: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

const PASSWORD_BASE =
  'w-full min-h-11 sm:min-h-10 rounded-md border bg-surface py-2 pl-3 pr-11 text-sm text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed';

function VisibilityToggle({
  isVisible,
  disabled,
  onToggle
}: {
  isVisible: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      aria-label={isVisible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
      aria-pressed={isVisible}
      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none"
    >
      {isVisible ? (
        <EyeOff className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Eye className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

function PasswordInputControl(
  props: Omit<PasswordFieldProps, 'label' | 'error' | 'hint' | 'id' | 'containerClassName'> & {
    ariaProps: FieldControlAriaProps;
  }
) {
  const {
    ariaProps: { borderClass, ...aria },
    className = '',
    disabled,
    ref,
    ...rest
  } = props;
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative">
      <input
        ref={ref}
        type={isVisible ? 'text' : 'password'}
        disabled={disabled}
        className={[PASSWORD_BASE, borderClass, className].filter(Boolean).join(' ')}
        {...aria}
        {...rest}
      />
      <VisibilityToggle
        isVisible={isVisible}
        disabled={disabled}
        onToggle={() => setIsVisible((prev) => !prev)}
      />
    </div>
  );
}

export function PasswordField(props: PasswordFieldProps) {
  const { label, error, hint, id, required, containerClassName, ...rest } = props;

  return (
    <FieldShell
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      containerClassName={containerClassName}
    >
      {(ariaProps) => <PasswordInputControl ariaProps={ariaProps} required={required} {...rest} />}
    </FieldShell>
  );
}
