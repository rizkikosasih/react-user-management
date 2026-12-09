export function normalizeBaseUrl(rawUrl?: string): string {
  const value = (rawUrl ?? '').trim();
  if (!value) {
    return '/api/v1';
  }
  const stripped = value.replace(/\/+$/, '');
  return stripped.length > 0 ? stripped : '/api/v1';
}

export function getApiBaseUrl(): string {
  return normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);
}
