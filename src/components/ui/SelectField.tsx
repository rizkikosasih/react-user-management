import { ChevronDown } from 'lucide-react';
import type { ReactNode, Ref, SelectHTMLAttributes } from 'react';
import { FieldShell } from './InputField';
import type { FieldControlAriaProps } from './InputField';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options?: readonly SelectOption[];
  placeholder?: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
  children?: ReactNode;
  ref?: Ref<HTMLSelectElement>;
}

const SELECT_BASE =
  'w-full min-h-11 sm:min-h-10 appearance-none rounded-md border bg-surface py-2 pl-3 pr-10 text-sm text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed';

function SelectControl(
  props: Omit<SelectFieldProps, 'label' | 'error' | 'hint' | 'id' | 'containerClassName'> & {
    ariaProps: FieldControlAriaProps;
  }
) {
  const {
    ariaProps: { borderClass, ...aria },
    options,
    placeholder,
    className = '',
    children,
    ref,
    ...rest
  } = props;

  return (
    <div className="relative">
      <select
        ref={ref}
        className={[SELECT_BASE, borderClass, className].filter(Boolean).join(' ')}
        {...aria}
        {...rest}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
        aria-hidden="true"
      />
    </div>
  );
}

export function SelectField(props: SelectFieldProps) {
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
      {(ariaProps) => <SelectControl ariaProps={ariaProps} required={required} {...rest} />}
    </FieldShell>
  );
}
