import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../types/api';

export function applyApiValidationErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  allowedFields?: readonly Path<TFieldValues>[]
): boolean {
  if (!(error instanceof ApiError) || !error.validations) {
    return false;
  }

  const entries = Object.entries(error.validations);
  if (entries.length === 0) {
    return false;
  }

  let applied = false;
  for (const [field, message] of entries) {
    if (!message) {
      continue;
    }
    if (field === 'body') {
      setError('root', { type: 'server', message });
      applied = true;
      continue;
    }
    if (!allowedFields || allowedFields.includes(field as Path<TFieldValues>)) {
      setError(field as Path<TFieldValues>, { type: 'server', message });
      applied = true;
      continue;
    }
    setError('root', { type: 'server', message });
    applied = true;
  }

  return applied;
}

function formatApiStatusMessage(error: ApiError): string {
  switch (error.status) {
    case 400: {
      if (error.message && error.message !== 'Invalid Input' && error.message !== 'Bad Request') {
        return error.message;
      }
      return 'Permintaan tidak valid. Periksa kembali data yang Anda masukkan.';
    }
    case 401: {
      if (/username atau password salah/i.test(error.message)) {
        return 'Username atau kata sandi salah.';
      }
      return 'Sesi Anda tidak valid atau sudah berakhir. Silakan masuk kembali.';
    }
    case 403:
      return 'Anda tidak memiliki izin untuk menjalankan tindakan ini.';
    case 404: {
      if (/user/i.test(error.message)) {
        return 'Pengguna tidak ditemukan.';
      }
      return 'Data yang diminta tidak ditemukan.';
    }
    case 409:
      return error.message || 'Terjadi konflik data. Nilai yang dimasukkan sudah terdaftar.';
    case 429:
      return 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.';
    default: {
      if (error.status >= 500) {
        return 'Terjadi kesalahan pada server. Silakan coba lagi nanti.';
      }
      return error.message || 'Terjadi kesalahan saat memproses permintaan.';
    }
  }
}

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return formatApiStatusMessage(error);
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name: unknown }).name === 'AbortError'
  ) {
    return 'Permintaan dibatalkan.';
  }
  if (error instanceof Error) {
    if (
      error instanceof TypeError ||
      /failed to fetch|network|econnrefused|load failed/i.test(error.message)
    ) {
      return 'Tidak dapat terhubung ke server. Periksa koneksi jaringan Anda.';
    }
    return error.message || 'Terjadi kesalahan yang tidak diketahui.';
  }
  return 'Terjadi kesalahan yang tidak diketahui.';
}
