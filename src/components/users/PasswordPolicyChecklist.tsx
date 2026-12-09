import { Check, Circle } from 'lucide-react';
import { evaluatePasswordPolicy } from '../../schemas/password-policy';

export interface PasswordPolicyChecklistProps {
  password: string;
}

export function PasswordPolicyChecklist({ password }: PasswordPolicyChecklistProps) {
  const results = evaluatePasswordPolicy(password);

  return (
    <div className="rounded-md border border-border bg-surface-muted/60 px-3.5 py-2.5">
      <p className="text-xs font-medium text-ink">Ketentuan kompleksitas kata sandi</p>
      <ul aria-live="polite" className="mt-2 space-y-1">
        {results.map((item) => (
          <li
            key={item.ruleId}
            className={`flex items-center gap-2 text-xs ${
              item.passed ? 'font-medium text-success' : 'text-ink-muted'
            }`}
          >
            {item.passed ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
