import { z } from 'zod';

export const loginSchema = z.object({
  username: z
    .string({ error: 'Username wajib diisi' })
    .trim()
    .min(1, { error: 'Username wajib diisi' })
    .min(4, { error: 'Username minimal 4 karakter' })
    .max(100, { error: 'Username maksimal 100 karakter' }),
  password: z
    .string({ error: 'Kata sandi wajib diisi' })
    .min(1, { error: 'Kata sandi wajib diisi' })
    .min(8, { error: 'Kata sandi minimal 8 karakter' })
    .max(100, { error: 'Kata sandi maksimal 100 karakter' })
});

export type LoginFormValues = z.output<typeof loginSchema>;
