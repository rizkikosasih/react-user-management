import { z } from 'zod';

export interface PasswordPolicyRule {
  id: 'minLength' | 'uppercase' | 'lowercase' | 'digit' | 'symbol';
  label: string;
  message: string;
  test: (value: string) => boolean;
}

export interface PasswordPolicyEvaluation {
  ruleId: PasswordPolicyRule['id'];
  label: string;
  passed: boolean;
}

const UPPERCASE_REGEX = /[A-Z]/;
const LOWERCASE_REGEX = /[a-z]/;
const DIGIT_REGEX = /[0-9]/;
const SYMBOL_REGEX = /[^A-Za-z0-9]/;

export const PASSWORD_POLICY_RULES: readonly PasswordPolicyRule[] = [
  {
    id: 'minLength',
    label: 'Minimal 8 karakter',
    message: 'Kata sandi minimal 8 karakter',
    test: (value) => value.length >= 8
  },
  {
    id: 'uppercase',
    label: 'Minimal 1 huruf besar (A-Z)',
    message: 'Kata sandi harus mengandung minimal 1 huruf besar',
    test: (value) => UPPERCASE_REGEX.test(value)
  },
  {
    id: 'lowercase',
    label: 'Minimal 1 huruf kecil (a-z)',
    message: 'Kata sandi harus mengandung minimal 1 huruf kecil',
    test: (value) => LOWERCASE_REGEX.test(value)
  },
  {
    id: 'digit',
    label: 'Minimal 1 angka (0-9)',
    message: 'Kata sandi harus mengandung minimal 1 angka',
    test: (value) => DIGIT_REGEX.test(value)
  },
  {
    id: 'symbol',
    label: 'Minimal 1 simbol (!@#$%^&*)',
    message: 'Kata sandi harus mengandung minimal 1 simbol',
    test: (value) => SYMBOL_REGEX.test(value)
  }
];

export function evaluatePasswordPolicy(password: string): PasswordPolicyEvaluation[] {
  return PASSWORD_POLICY_RULES.map((rule) => ({
    ruleId: rule.id,
    label: rule.label,
    passed: rule.test(password)
  }));
}

export const strongPasswordSchema = z
  .string({ error: 'Kata sandi wajib diisi' })
  .min(1, { error: 'Kata sandi wajib diisi' })
  .min(8, { error: 'Kata sandi minimal 8 karakter' })
  .max(100, { error: 'Kata sandi maksimal 100 karakter' })
  .regex(UPPERCASE_REGEX, { error: 'Kata sandi harus mengandung minimal 1 huruf besar' })
  .regex(LOWERCASE_REGEX, { error: 'Kata sandi harus mengandung minimal 1 huruf kecil' })
  .regex(DIGIT_REGEX, { error: 'Kata sandi harus mengandung minimal 1 angka' })
  .regex(SYMBOL_REGEX, { error: 'Kata sandi harus mengandung minimal 1 simbol' });
