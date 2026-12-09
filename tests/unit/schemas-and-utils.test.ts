import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import type { UseFormSetError } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '../../src/contexts/ToastContext';
import { useDebouncedValue } from '../../src/hooks/useDebouncedValue';
import {
  useChangeUserPassword,
  useCreateUser,
  useDeleteUser,
  useExportUsersCsv,
  usePatchUserProfile,
  useReplaceUserProfile,
  useRestoreUser,
  useUserDetail,
  useUsersList,
  useUsersSummary,
  userQueryKeys
} from '../../src/hooks/useUsersQueries';
import { loginSchema } from '../../src/schemas/auth.schema';
import {
  PASSWORD_POLICY_RULES,
  evaluatePasswordPolicy,
  strongPasswordSchema
} from '../../src/schemas/password-policy';
import {
  changePasswordSchema,
  createUserSchema,
  deleteUserSchema,
  patchUserSchema,
  replaceUserSchema,
  userFilterSchema,
  validateDateRangeFilter
} from '../../src/schemas/user.schema';
import { clearAccessToken, setAccessToken } from '../../src/services/token-store';
import { ApiError } from '../../src/types/api';
import type { PublicUser } from '../../src/types/auth';
import { formatDateOnly, formatDateTime, toDateInputValue } from '../../src/utils/date';
import { downloadBlob } from '../../src/utils/download';
import { applyApiValidationErrors, getApiErrorMessage } from '../../src/utils/error-mapper';

const sampleUser: PublicUser = {
  id: 5,
  username: 'siti.rahma',
  name: 'Siti Rahma',
  role: 'user',
  created_by: 1,
  updated_by: null,
  created_at: '2026-12-10T08:30:00.000Z',
  updated_at: '2026-12-10T09:00:00.000Z',
  deleted_at: null
};

describe('Zod v4 auth and user schemas', () => {
  it('validates and trims loginSchema while preserving password spaces', () => {
    const parsed = loginSchema.safeParse({
      username: '  admin.satu  ',
      password: ' Password123! '
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.username).toBe('admin.satu');
      expect(parsed.data.password).toBe(' Password123! ');
    }

    const invalid = loginSchema.safeParse({ username: 'abc', password: '123' });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.error.issues[0].message).toContain('minimal');
    }
  });

  it('validates createUserSchema including password confirmation match', () => {
    const mismatch = createUserSchema.safeParse({
      name: 'Budi Santoso',
      username: 'budi.santoso',
      password: 'Password123!',
      confirm_password: 'DifferentPassword123!',
      role: 'user'
    });

    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0].path).toEqual(['confirm_password']);
    }

    const valid = createUserSchema.safeParse({
      name: '  Budi Santoso  ',
      username: '  budi.santoso  ',
      password: 'Password123!',
      confirm_password: 'Password123!',
      role: 'admin'
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe('Budi Santoso');
      expect(valid.data.username).toBe('budi.santoso');
    }
  });

  it('validates replace, patch, changePassword, and deleteUser schemas', () => {
    expect(
      replaceUserSchema.safeParse({ name: 'Nama Lengkap', username: 'nama.user', role: 'user' })
        .success
    ).toBe(true);

    const emptyPatch = patchUserSchema.safeParse({});
    expect(emptyPatch.success).toBe(false);
    if (!emptyPatch.success) {
      expect(emptyPatch.error.issues[0].path).toEqual(['body']);
    }

    expect(patchUserSchema.safeParse({ name: 'Nama Baru' }).success).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        password: 'PasswordBaru123!',
        confirm_password: 'TidakCocok123!'
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        password: 'PasswordBaru123!',
        confirm_password: 'PasswordBaru123!'
      }).success
    ).toBe(true);

    expect(deleteUserSchema.safeParse({ confirm_password: 'short' }).success).toBe(false);
    expect(deleteUserSchema.safeParse({ confirm_password: 'AdminPassword123!' }).success).toBe(
      true
    );
  });

  it('enforces Password Complexity Policy on createUserSchema and changePasswordSchema while keeping loginSchema and deleteUserSchema permissive', () => {
    expect(PASSWORD_POLICY_RULES).toHaveLength(5);

    const weakEvaluation = evaluatePasswordPolicy('ab');
    expect(weakEvaluation).toEqual([
      { ruleId: 'minLength', label: 'Minimal 8 karakter', passed: false },
      { ruleId: 'uppercase', label: 'Minimal 1 huruf besar (A-Z)', passed: false },
      { ruleId: 'lowercase', label: 'Minimal 1 huruf kecil (a-z)', passed: true },
      { ruleId: 'digit', label: 'Minimal 1 angka (0-9)', passed: false },
      { ruleId: 'symbol', label: 'Minimal 1 simbol (!@#$%^&*)', passed: false }
    ]);

    const strongEvaluation = evaluatePasswordPolicy('Abcd123!');
    expect(strongEvaluation.every((item) => item.passed)).toBe(true);

    expect(strongPasswordSchema.safeParse('Abc123!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('abcd123!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('ABCD123!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('Abcdefg!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('Abcdefg1').success).toBe(false);
    expect(strongPasswordSchema.safeParse('Ab1!' + 'a'.repeat(97)).success).toBe(false);
    expect(strongPasswordSchema.safeParse('Abcdef1!').success).toBe(true);

    expect(
      createUserSchema.safeParse({
        name: 'Pengguna Uji',
        username: 'pengguna.uji',
        password: 'password123',
        confirm_password: 'password123',
        role: 'user'
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        password: 'password123',
        confirm_password: 'password123'
      }).success
    ).toBe(false);

    expect(
      loginSchema.safeParse({
        username: 'user0',
        password: 'password123'
      }).success
    ).toBe(true);

    expect(
      deleteUserSchema.safeParse({
        confirm_password: 'password123'
      }).success
    ).toBe(true);
  });

  it('validates date range filters and rejects inverted or impossible dates', () => {
    expect(validateDateRangeFilter()).toBe(true);
    expect(validateDateRangeFilter('2026-12-01', '2026-12-10')).toBe(true);
    expect(validateDateRangeFilter('2026-12-10T08:00:00.000Z', '2026-12-10T10:00:00.000Z')).toBe(
      true
    );
    expect(validateDateRangeFilter('2026-12-10', '2026-12-10')).toBe(true);
    expect(validateDateRangeFilter('2026-12-10', '')).toBe(true);
    expect(validateDateRangeFilter('2026-12-12', '2026-12-10')).toBe(false);
    expect(validateDateRangeFilter('2026-02-31', '2026-12-10')).toBe(false);

    expect(
      userFilterSchema.safeParse({ createdFrom: '', createdTo: '2026-12-10', role: '' }).success
    ).toBe(true);
    expect(userFilterSchema.safeParse({ status: 'active' }).success).toBe(true);
    expect(userFilterSchema.safeParse({ status: 'deleted' }).success).toBe(true);
    expect(userFilterSchema.safeParse({ status: 'all' }).success).toBe(true);
    expect(userFilterSchema.safeParse({ status: 'archived' }).success).toBe(false);
    expect(userFilterSchema.safeParse({ createdFrom: 'bukan-tanggal' }).success).toBe(false);

    const invalidFilter = userFilterSchema.safeParse({
      createdFrom: '2026-12-15',
      createdTo: '2026-12-10'
    });
    expect(invalidFilter.success).toBe(false);
    if (!invalidFilter.success) {
      expect(invalidFilter.error.issues[0].path).toEqual(['createdTo']);
    }
  });
});

describe('date, download, and error-mapper utilities', () => {
  it('formats valid ISO dates in id-ID locale and handles invalid values safely', () => {
    const formattedDateTime = formatDateTime('2026-12-10T08:30:00.000Z');
    expect(formattedDateTime).toContain('2026');
    expect(formattedDateTime).not.toBe('-');

    const formattedDateOnly = formatDateOnly('2026-12-10T08:30:00.000Z');
    expect(formattedDateOnly).toContain('2026');

    expect(formatDateTime(null)).toBe('-');
    expect(formatDateTime('invalid-date')).toBe('-');
    expect(formatDateOnly(undefined, 'Belum ada')).toBe('Belum ada');
    expect(toDateInputValue('2026-12-10T08:30:00.000Z')).toBe('2026-12-10');
    expect(toDateInputValue('not-a-date')).toBe('');
  });

  it('triggers anchor download and revokes object URL', () => {
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test-csv-url');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const blob = new Blob(['id,username\n1,admin\n'], { type: 'text/csv' });
    downloadBlob(blob, 'users-export.csv');

    expect(createSpy).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:test-csv-url');
    expect(document.body.querySelectorAll('a')).toHaveLength(0);

    createSpy.mockRestore();
    revokeSpy.mockRestore();
    clickSpy.mockRestore();
  });

  it('maps API validation errors to React Hook Form setError and formats status messages', () => {
    type SampleForm = {
      username: string;
      name: string;
    };

    const setErrorSpy = vi.fn();
    const setErrorMock: UseFormSetError<SampleForm> = (name, errorOption) => {
      setErrorSpy(name, errorOption);
    };
    const validationErr = new ApiError(400, 'Invalid Input', {
      validations: {
        username: 'Username minimal 4 karakter',
        body: 'Minimal satu kolom wajib diisi'
      }
    });

    const applied = applyApiValidationErrors(validationErr, setErrorMock, ['username', 'name']);
    expect(applied).toBe(true);
    expect(setErrorSpy).toHaveBeenCalledWith('username', {
      type: 'server',
      message: 'Username minimal 4 karakter'
    });
    expect(setErrorSpy).toHaveBeenCalledWith('root', {
      type: 'server',
      message: 'Minimal satu kolom wajib diisi'
    });

    const extraFieldErr = new ApiError(400, 'Invalid Input', {
      validations: {
        role: 'Peran tidak sah',
        emptyField: ''
      }
    });
    expect(applyApiValidationErrors(extraFieldErr, setErrorMock, ['username'])).toBe(true);
    expect(setErrorSpy).toHaveBeenCalledWith('root', {
      type: 'server',
      message: 'Peran tidak sah'
    });

    expect(
      applyApiValidationErrors(
        new ApiError(400, 'Invalid Input', { validations: {} }),
        setErrorMock
      )
    ).toBe(false);
    expect(applyApiValidationErrors(new Error('other'), setErrorMock)).toBe(false);

    expect(getApiErrorMessage(new ApiError(400, 'Invalid Input'))).toContain('tidak valid');
    expect(getApiErrorMessage(new ApiError(400, 'Kata sandi saat ini salah'))).toBe(
      'Kata sandi saat ini salah'
    );
    expect(getApiErrorMessage(new ApiError(401, 'username atau password salah'))).toContain(
      'Username atau kata sandi salah'
    );
    expect(getApiErrorMessage(new ApiError(401, 'Unauthorized'))).toContain('Sesi');
    expect(getApiErrorMessage(new ApiError(403, 'Forbidden'))).toContain('izin');
    expect(getApiErrorMessage(new ApiError(404, 'User tidak ditemukan'))).toContain(
      'tidak ditemukan'
    );
    expect(getApiErrorMessage(new ApiError(404, 'Resource tidak ditemukan'))).toBe(
      'Data yang diminta tidak ditemukan.'
    );
    expect(getApiErrorMessage(new ApiError(409, 'Username sudah digunakan'))).toBe(
      'Username sudah digunakan'
    );
    expect(getApiErrorMessage(new ApiError(409, ''))).toContain('konflik');
    expect(getApiErrorMessage(new ApiError(429, 'Too many requests'))).toContain(
      'Terlalu banyak permintaan'
    );
    expect(getApiErrorMessage(new ApiError(500, 'Internal Server Error'))).toContain('server');
    expect(getApiErrorMessage(new ApiError(422, 'Unprocessable'))).toBe('Unprocessable');
    expect(getApiErrorMessage(new DOMException('Aborted', 'AbortError'))).toContain('dibatalkan');
    expect(getApiErrorMessage(new TypeError('Failed to fetch'))).toContain('koneksi');
    expect(getApiErrorMessage(new Error('Galat khusus'))).toBe('Galat khusus');
    expect(getApiErrorMessage('unknown-value')).toContain('tidak diketahui');
  });
});

describe('ToastContext and useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function ToastConsumerProbe() {
    const { toasts, success, error, warning, info, dismissToast, clearToasts } = useToast();
    return createElement(
      'div',
      null,
      createElement(
        'button',
        { type: 'button', onClick: () => success('Berhasil', 'Data tersimpan') },
        'Tambah Sukses'
      ),
      createElement(
        'button',
        { type: 'button', onClick: () => error('Gagal', 'Permintaan ditolak') },
        'Tambah Galat'
      ),
      createElement(
        'button',
        { type: 'button', onClick: () => warning('Peringatan', 'Periksa ulang') },
        'Tambah Peringatan'
      ),
      createElement(
        'button',
        { type: 'button', onClick: () => info('Informasi', 'Proses selesai') },
        'Tambah Info'
      ),
      createElement('button', { type: 'button', onClick: () => clearToasts() }, 'Bersihkan'),
      createElement(
        'ul',
        null,
        toasts.map((item) =>
          createElement(
            'li',
            { key: item.id, onClick: () => dismissToast(item.id) },
            `${item.variant}:${item.title}:${item.description}`
          )
        )
      )
    );
  }

  it('throws clear error when useToast is called outside ToastProvider', () => {
    expect(() => renderHook(() => useToast())).toThrow(
      'useToast harus digunakan di dalam ToastProvider'
    );
  });

  it('queues, evicts overflow, manually dismisses, auto-dismisses, and cleans up toast timers', () => {
    const { unmount } = render(
      createElement(ToastProvider, null, createElement(ToastConsumerProbe))
    );

    act(() => {
      screen.getByText('Tambah Sukses').click();
      screen.getByText('Tambah Galat').click();
      screen.getByText('Tambah Peringatan').click();
      screen.getByText('Tambah Info').click();
      screen.getByText('Tambah Sukses').click();
      screen.getByText('Tambah Info').click();
    });

    expect(screen.getAllByRole('listitem')).toHaveLength(5);

    act(() => {
      screen.getByText('error:Gagal:Permintaan ditolak').click();
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(4);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);

    act(() => {
      screen.getByText('Tambah Sukses').click();
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    act(() => {
      screen.getByText('Bersihkan').click();
    });
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);

    act(() => {
      screen.getByText('Tambah Peringatan').click();
    });
    unmount();
  });

  it('debounces rapid value changes cleanly', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }: { value: string; delay: number }) => useDebouncedValue(value, delay),
      { initialProps: { value: 'a', delay: 300 } }
    );

    expect(result.current).toBe('a');

    rerender({ value: 'ab', delay: 300 });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe('a');

    rerender({ value: 'abc', delay: 300 });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe('a');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('abc');
  });
});

describe('useUsersQueries hooks', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    setAccessToken('jwt-query', '2026-12-10T01:00:00.000Z');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearAccessToken();
  });

  function createWrapper() {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false }
      }
    });
    const Wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children);
    return { queryClient, Wrapper };
  }

  it('generates stable query keys and executes list, summary, and detail queries', async () => {
    expect(userQueryKeys.all).toEqual(['users']);
    expect(userQueryKeys.list({ page: 2 })).toEqual(['users', 'list', { page: 2 }]);
    expect(userQueryKeys.summary()).toEqual(['users', 'summary']);
    expect(userQueryKeys.detail(5)).toEqual(['users', 'detail', 5]);

    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [sampleUser],
            meta: { totalData: 1, totalPage: 1, currentPage: 1, perPage: 10 }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ role: 'user', total: 1 }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: sampleUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    const { Wrapper } = createWrapper();
    const listHook = renderHook(() => useUsersList({ page: 1, limit: 10 }), { wrapper: Wrapper });
    const summaryHook = renderHook(() => useUsersSummary(), { wrapper: Wrapper });
    const disabledDetailHook = renderHook(() => useUserDetail(null), { wrapper: Wrapper });
    const detailHook = renderHook(() => useUserDetail(5), { wrapper: Wrapper });

    await waitFor(() => {
      expect(listHook.result.current.isSuccess).toBe(true);
      expect(summaryHook.result.current.isSuccess).toBe(true);
      expect(detailHook.result.current.isSuccess).toBe(true);
    });

    expect(disabledDetailHook.result.current.fetchStatus).toBe('idle');
    expect(listHook.result.current.data?.data[0].username).toBe('siti.rahma');
    expect(summaryHook.result.current.data?.data[0].total).toBe(1);
    expect(detailHook.result.current.data?.data.id).toBe(5);
  });

  it('invalidates relevant queries after mutations and triggers CSV download', async () => {
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:query-export');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: sampleUser }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { ...sampleUser, name: 'Siti Baru' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { ...sampleUser, name: 'Siti Utuh' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response('id,username\n5,siti.rahma\n', {
          status: 200,
          headers: { 'Content-Disposition': 'attachment; filename="pengguna.csv"' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: 5,
              username: 'siti.rahma',
              name: 'Siti Rahma',
              role: 'user',
              created_at: '2026-12-01T00:00:00.000Z',
              updated_at: '2026-12-10T00:00:00.000Z',
              deleted_at: null
            }
          }),
          { status: 200 }
        )
      );

    const { queryClient, Wrapper } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const removeSpy = vi.spyOn(queryClient, 'removeQueries');

    const createHook = renderHook(() => useCreateUser(), { wrapper: Wrapper });
    const patchHook = renderHook(() => usePatchUserProfile(), { wrapper: Wrapper });
    const replaceHook = renderHook(() => useReplaceUserProfile(), { wrapper: Wrapper });
    const passwordHook = renderHook(() => useChangeUserPassword(), { wrapper: Wrapper });
    const deleteHook = renderHook(() => useDeleteUser(), { wrapper: Wrapper });
    const exportHook = renderHook(() => useExportUsersCsv(), { wrapper: Wrapper });
    const restoreHook = renderHook(() => useRestoreUser(), { wrapper: Wrapper });

    await act(async () => {
      await createHook.result.current.mutateAsync({
        name: 'Siti Rahma',
        username: 'siti.rahma',
        password: 'Password123!',
        confirm_password: 'Password123!',
        role: 'user'
      });
      await patchHook.result.current.mutateAsync({ id: 5, payload: { name: 'Siti Baru' } });
      await replaceHook.result.current.mutateAsync({
        id: 5,
        payload: { name: 'Siti Utuh', username: 'siti.rahma', role: 'user' }
      });
      await passwordHook.result.current.mutateAsync({
        id: 5,
        payload: { password: 'PasswordBaru123!', confirm_password: 'PasswordBaru123!' }
      });
      await deleteHook.result.current.mutateAsync({
        id: 5,
        payload: { confirm_password: 'AdminPassword123!' }
      });
      await exportHook.result.current.mutateAsync({ role: 'user' });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.lists() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.summaries() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.detail(5) });
    expect(removeSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.detail(5) });
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:query-export');

    invalidateSpy.mockClear();
    await act(async () => {
      await restoreHook.result.current.mutateAsync(5);
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.lists() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.summaries() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: userQueryKeys.detail(5) });

    createSpy.mockRestore();
    revokeSpy.mockRestore();
    clickSpy.mockRestore();
  });
});
