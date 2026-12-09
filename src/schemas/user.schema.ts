import { z } from 'zod';
import { strongPasswordSchema } from './password-policy';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseFilterDate(value: string, endOfDay: boolean): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const suffix = endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const parsed = new Date(`${trimmed}${suffix}`);
    if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(trimmed)) {
      return null;
    }
    return parsed;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function validateDateRangeFilter(createdFrom?: string, createdTo?: string): boolean {
  const fromRaw = createdFrom?.trim() ?? '';
  const toRaw = createdTo?.trim() ?? '';
  if (!fromRaw || !toRaw) {
    return true;
  }
  const fromDate = parseFilterDate(fromRaw, false);
  const toDate = parseFilterDate(toRaw, true);
  if (!fromDate || !toDate) {
    return false;
  }
  return fromDate.getTime() <= toDate.getTime();
}

const nameFieldSchema = z
  .string({ error: 'Nama wajib diisi' })
  .trim()
  .min(1, { error: 'Nama wajib diisi' })
  .min(4, { error: 'Nama minimal 4 karakter' })
  .max(100, { error: 'Nama maksimal 100 karakter' });

const usernameFieldSchema = z
  .string({ error: 'Username wajib diisi' })
  .trim()
  .min(1, { error: 'Username wajib diisi' })
  .min(4, { error: 'Username minimal 4 karakter' })
  .max(100, { error: 'Username maksimal 100 karakter' });

const roleFieldSchema = z.enum(['admin', 'user'], {
  error: 'Peran harus berupa admin atau user'
});

export const createUserSchema = z
  .object({
    name: nameFieldSchema,
    username: usernameFieldSchema,
    password: strongPasswordSchema,
    confirm_password: z
      .string({ error: 'Konfirmasi kata sandi wajib diisi' })
      .min(1, { error: 'Konfirmasi kata sandi wajib diisi' }),
    role: roleFieldSchema
  })
  .check((ctx) => {
    if (ctx.value.password !== ctx.value.confirm_password) {
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: ['confirm_password'],
        message: 'Konfirmasi kata sandi harus sama dengan kata sandi'
      });
    }
  });

export const replaceUserSchema = z.object({
  name: nameFieldSchema,
  username: usernameFieldSchema,
  role: roleFieldSchema
});

export const patchUserSchema = z
  .object({
    name: z
      .string({ error: 'Nama harus berupa teks' })
      .trim()
      .min(4, { error: 'Nama minimal 4 karakter' })
      .max(100, { error: 'Nama maksimal 100 karakter' })
      .optional(),
    username: z
      .string({ error: 'Username harus berupa teks' })
      .trim()
      .min(4, { error: 'Username minimal 4 karakter' })
      .max(100, { error: 'Username maksimal 100 karakter' })
      .optional(),
    role: roleFieldSchema.optional()
  })
  .check((ctx) => {
    const { name, username, role } = ctx.value;
    if (name === undefined && username === undefined && role === undefined) {
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: ['body'],
        message: 'Minimal satu kolom (nama, username, atau peran) wajib diisi'
      });
    }
  });

export const changePasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirm_password: z
      .string({ error: 'Konfirmasi kata sandi wajib diisi' })
      .min(1, { error: 'Konfirmasi kata sandi wajib diisi' })
  })
  .check((ctx) => {
    if (ctx.value.password !== ctx.value.confirm_password) {
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: ['confirm_password'],
        message: 'Konfirmasi kata sandi harus sama dengan kata sandi'
      });
    }
  });

export const deleteUserSchema = z.object({
  confirm_password: z
    .string({ error: 'Konfirmasi kata sandi wajib diisi' })
    .min(1, { error: 'Konfirmasi kata sandi wajib diisi' })
    .min(8, { error: 'Konfirmasi kata sandi minimal 8 karakter' })
    .max(100, { error: 'Konfirmasi kata sandi maksimal 100 karakter' })
});

function createOptionalDateFilterSchema(label: string, endOfDay: boolean) {
  return z
    .string()
    .trim()
    .optional()
    .check((ctx) => {
      if (!ctx.value) {
        return;
      }
      if (!parseFilterDate(ctx.value, endOfDay)) {
        ctx.issues.push({
          code: 'custom',
          input: ctx.value,
          message: `Format ${label} tidak valid`
        });
      }
    });
}

export const userFilterSchema = z
  .object({
    q: z.string().trim().max(100, { error: 'Kata kunci maksimal 100 karakter' }).optional(),
    role: z.union([z.enum(['admin', 'user']), z.literal('')]).optional(),
    status: z.enum(['active', 'deleted', 'all']).optional(),
    createdFrom: createOptionalDateFilterSchema('tanggal awal', false),
    createdTo: createOptionalDateFilterSchema('tanggal akhir', true),
    sortBy: z.enum(['id', 'username', 'name', 'role', 'created_at', 'updated_at']).optional(),
    sortDir: z.enum(['asc', 'desc']).optional()
  })
  .check((ctx) => {
    const { createdFrom, createdTo } = ctx.value;
    if (
      createdFrom &&
      createdTo &&
      parseFilterDate(createdFrom, false) &&
      parseFilterDate(createdTo, true) &&
      !validateDateRangeFilter(createdFrom, createdTo)
    ) {
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: ['createdTo'],
        message: 'Tanggal akhir tidak boleh lebih awal dari tanggal awal'
      });
    }
  });

export type CreateUserFormValues = z.output<typeof createUserSchema>;
export type ReplaceUserFormValues = z.output<typeof replaceUserSchema>;
export type PatchUserFormValues = z.output<typeof patchUserSchema>;
export type ChangePasswordFormValues = z.output<typeof changePasswordSchema>;
export type DeleteUserFormValues = z.output<typeof deleteUserSchema>;
export type UserFilterFormValues = z.output<typeof userFilterSchema>;
