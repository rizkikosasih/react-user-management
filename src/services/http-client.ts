import { getApiBaseUrl } from '../config/env';
import { ApiError } from '../types/api';
import type { AuthDataResponse, AuthSession } from '../types/auth';
import { clearAccessToken, getAccessToken, setAccessToken } from './token-store';

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: object;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
}

export interface BlobDownloadResult {
  blob: Blob;
  filename: string;
}

type SessionUpdater = (session: AuthSession) => void;
type UnauthorizedHandler = () => void;

const NO_RETRY_AUTH_PATHS = new Set(['/auth/login', '/auth/refresh', '/auth/logout']);
const DEFAULT_EXPORT_FILENAME = 'users-export.csv';

const REFRESH_LOCK_NAME = 'user-management:refresh-session';
const REFRESH_TIMEOUT_MS = 15_000;

let refreshInFlight: Promise<AuthSession> | null = null;
let sessionUpdater: SessionUpdater | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

function normalizePath(path: string): string {
  const pathWithoutQuery = path.split('?')[0] ?? '';
  return pathWithoutQuery.startsWith('/') ? pathWithoutQuery : `/${pathWithoutQuery}`;
}

export function buildApiUrl(path: string, query?: object): string {
  const base = `${getApiBaseUrl()}${normalizePath(path)}`;
  if (!query) {
    return base;
  }

  const params = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === undefined || rawValue === null) {
      continue;
    }
    if (
      typeof rawValue !== 'string' &&
      typeof rawValue !== 'number' &&
      typeof rawValue !== 'boolean'
    ) {
      continue;
    }
    const serialized = String(rawValue);
    if (serialized === '') {
      continue;
    }
    params.set(key, serialized);
  }

  const queryString = params.toString();
  return queryString ? `${base}?${queryString}` : base;
}

function sanitizeFilename(rawName: string, fallback: string): string {
  const unquoted = rawName.trim().replace(/^["']|["']$/g, '');
  const baseName = unquoted.split(/[/\\]/).pop()?.trim() ?? '';
  return baseName.length > 0 ? baseName : fallback;
}

export function parseContentDispositionFilename(
  header: string | null,
  fallback = DEFAULT_EXPORT_FILENAME
): string {
  if (!header) {
    return fallback;
  }

  const utf8Match = /filename\*=(?:UTF-8''|utf-8'')([^;\r\n]+)/.exec(header);
  if (utf8Match?.[1]) {
    try {
      return sanitizeFilename(decodeURIComponent(utf8Match[1]), fallback);
    } catch {
      return sanitizeFilename(utf8Match[1], fallback);
    }
  }

  const quotedMatch = /filename="([^"]+)"/i.exec(header);
  if (quotedMatch?.[1]) {
    return sanitizeFilename(quotedMatch[1], fallback);
  }

  const plainMatch = /filename=([^;\r\n]+)/i.exec(header);
  if (plainMatch?.[1]) {
    return sanitizeFilename(plainMatch[1], fallback);
  }

  return fallback;
}

export function setSessionUpdater(handler: SessionUpdater | null): () => void {
  sessionUpdater = handler;
  return () => {
    if (sessionUpdater === handler) {
      sessionUpdater = null;
    }
  };
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export function notifySessionChange(session: AuthSession): void {
  sessionUpdater?.(session);
}

function extractValidations(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') {
      entries[key] = value;
    }
  }
  return Object.keys(entries).length > 0 ? entries : undefined;
}

async function buildApiError(response: Response): Promise<ApiError> {
  const requestIdHeader = response.headers.get('X-Request-Id');
  const requestId = requestIdHeader && requestIdHeader.length > 0 ? requestIdHeader : undefined;
  let message = response.statusText || `Permintaan gagal (${response.status})`;
  let validations: Record<string, string> | undefined;

  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      if (typeof record.message === 'string' && record.message.length > 0) {
        message = record.message;
      }
      validations = extractValidations(record.validations);
    }
  } catch {
    return new ApiError(response.status, message, { requestId });
  }

  return new ApiError(response.status, message, { validations, requestId });
}

function buildRequestInit(options: HttpRequestOptions, includeAuth: boolean): RequestInit {
  const headers = new Headers(options.headers);
  if (includeAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  let serializedBody: BodyInit | undefined;
  if (options.body !== undefined) {
    if (
      typeof options.body === 'string' ||
      options.body instanceof FormData ||
      options.body instanceof Blob
    ) {
      serializedBody = options.body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = JSON.stringify(options.body);
    }
  }

  return {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: serializedBody,
    signal: options.signal
  };
}

async function executeRefresh(): Promise<AuthSession> {
  const response = await fetch(buildApiUrl('/auth/refresh'), {
    method: 'POST',
    credentials: 'include',
    signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS)
  });

  if (!response.ok) {
    const apiError = await buildApiError(response);
    if (response.status === 401) {
      clearAccessToken();
      unauthorizedHandler?.();
    }
    throw apiError;
  }

  const payload = (await response.json()) as AuthDataResponse;
  setAccessToken(payload.data.token, payload.data.expiredAt);
  notifySessionChange(payload.data);
  return payload.data;
}

async function executeRefreshWithTabLock(): Promise<AuthSession> {
  const locks = navigator.locks as LockManager | undefined;
  if (!locks) {
    return executeRefresh();
  }
  return locks.request(REFRESH_LOCK_NAME, executeRefresh);
}

export async function refreshAccessTokenMutex(): Promise<AuthSession> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = executeRefreshWithTabLock().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

function shouldRetryAuth(path: string, options: HttpRequestOptions): boolean {
  if (options.skipAuthRefresh) {
    return false;
  }
  return !NO_RETRY_AUTH_PATHS.has(normalizePath(path));
}

async function fetchWithAuthRetry(
  path: string,
  options: HttpRequestOptions = {}
): Promise<Response> {
  const url = buildApiUrl(path, options.query);
  const response = await fetch(url, buildRequestInit(options, true));

  if (response.status === 401 && shouldRetryAuth(path, options)) {
    await refreshAccessTokenMutex();
    return fetch(url, buildRequestInit(options, true));
  }

  return response;
}

export async function requestJson<T>(path: string, options?: HttpRequestOptions): Promise<T> {
  const response = await fetchWithAuthRetry(path, options);
  if (!response.ok) {
    throw await buildApiError(response);
  }
  return (await response.json()) as T;
}

export async function requestVoid(path: string, options?: HttpRequestOptions): Promise<void> {
  const response = await fetchWithAuthRetry(path, options);
  if (!response.ok) {
    throw await buildApiError(response);
  }
}

export async function requestBlob(
  path: string,
  options?: HttpRequestOptions
): Promise<BlobDownloadResult> {
  const response = await fetchWithAuthRetry(path, options);
  if (!response.ok) {
    throw await buildApiError(response);
  }
  const blob = await response.blob();
  const filename = parseContentDispositionFilename(response.headers.get('Content-Disposition'));
  return { blob, filename };
}

export const httpClient = {
  requestJson,
  requestVoid,
  requestBlob
};
