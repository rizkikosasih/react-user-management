import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildApiUrl,
  parseContentDispositionFilename,
  requestBlob,
  requestJson,
  requestVoid,
  setSessionUpdater,
  setUnauthorizedHandler
} from '../../src/services/http-client';
import {
  clearAccessToken,
  getAccessToken,
  getTokenExpiredAt,
  setAccessToken
} from '../../src/services/token-store';
import {
  changeUserPassword,
  createUser,
  deleteUser,
  exportUsersCsv,
  getUserById,
  getUsersSummary,
  listUsers,
  patchUser,
  replaceUser
} from '../../src/services/user.service';
import { ApiError } from '../../src/types/api';
import type { AuthSession } from '../../src/types/auth';

function createJsonResponse(
  status: number,
  body: unknown,
  headers?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
}

const sampleSession: AuthSession = {
  token: 'fresh-access-token',
  expiredAt: '2026-12-10T02:00:00.000Z',
  user: {
    id: 1,
    username: 'admin',
    name: 'Super Admin',
    role: 'admin',
    created_by: null,
    updated_by: null,
    created_at: '2026-12-10T00:00:00.000Z',
    updated_at: '2026-12-10T00:00:00.000Z',
    deleted_at: null
  }
};

describe('token-store', () => {
  beforeEach(() => {
    clearAccessToken();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('stores and clears access token and expiration strictly in memory', () => {
    expect(getAccessToken()).toBeNull();
    expect(getTokenExpiredAt()).toBeNull();

    setAccessToken('mem-token', '2026-12-10T01:00:00.000Z');
    expect(getAccessToken()).toBe('mem-token');
    expect(getTokenExpiredAt()).toBe('2026-12-10T01:00:00.000Z');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    clearAccessToken();
    expect(getAccessToken()).toBeNull();
    expect(getTokenExpiredAt()).toBeNull();
  });
});

describe('http-client URL and Content-Disposition helpers', () => {
  it('builds URL ignoring undefined, null, and empty string query values', () => {
    const url = buildApiUrl('/users', {
      page: 2,
      limit: 20,
      q: '',
      role: undefined,
      createdFrom: null,
      sortBy: 'name'
    });

    expect(url).toBe('/api/v1/users?page=2&limit=20&sortBy=name');
    expect(buildApiUrl('users/summary')).toBe('/api/v1/users/summary');
  });

  it('parses filename from Content-Disposition header with safe fallback', () => {
    expect(parseContentDispositionFilename('attachment; filename="laporan-pengguna.csv"')).toBe(
      'laporan-pengguna.csv'
    );
    expect(parseContentDispositionFilename('attachment; filename=ekspor.csv')).toBe('ekspor.csv');
    expect(
      parseContentDispositionFilename("attachment; filename*=UTF-8''data%20pengguna.csv")
    ).toBe('data pengguna.csv');
    expect(parseContentDispositionFilename("attachment; filename*=UTF-8''%E0%A4%A.csv")).toBe(
      '%E0%A4%A.csv'
    );
    expect(parseContentDispositionFilename('attachment')).toBe('users-export.csv');
    expect(parseContentDispositionFilename(null)).toBe('users-export.csv');
  });
});

describe('http-client request behavior and single-flight refresh', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearAccessToken();
    setSessionUpdater(null);
    setUnauthorizedHandler(null);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setSessionUpdater(null);
    setUnauthorizedHandler(null);
  });

  it('sends credentials include and Bearer header when access token exists', async () => {
    setAccessToken('jwt-123', '2026-12-10T01:00:00.000Z');
    fetchMock.mockResolvedValueOnce(createJsonResponse(200, { data: { ok: true } }));

    const result = await requestJson<{ data: { ok: boolean } }>('/users/summary');

    expect(result.data.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/users/summary');
    expect(init?.credentials).toBe('include');
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer jwt-123');
  });

  it('throws ApiError with validations and X-Request-Id from JSON error response', async () => {
    fetchMock.mockResolvedValueOnce(
      createJsonResponse(
        400,
        {
          message: 'Invalid Input',
          validations: {
            username: 'username minimal 4 karakter'
          }
        },
        { 'X-Request-Id': 'req-abc-123' }
      )
    );

    let caughtError: unknown;
    try {
      await requestJson('/users', {
        method: 'POST',
        body: { username: 'ab' }
      });
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(ApiError);
    const apiError = caughtError as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.message).toBe('Invalid Input');
    expect(apiError.validations).toEqual({ username: 'username minimal 4 karakter' });
    expect(apiError.requestId).toBe('req-abc-123');
  });

  it('falls back cleanly when error body is not valid JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('Bad Gateway', {
        status: 502,
        statusText: 'Bad Gateway',
        headers: { 'X-Request-Id': 'req-502' }
      })
    );

    await expect(requestVoid('/users/1', { method: 'DELETE' })).rejects.toMatchObject({
      status: 502,
      message: 'Bad Gateway',
      requestId: 'req-502'
    });
  });

  it('deduplicates concurrent 401 refresh calls and retries each original request once', async () => {
    setAccessToken('expired-token', '2026-12-10T00:00:00.000Z');
    const sessionListener = vi.fn();
    const unsub = setSessionUpdater(sessionListener);

    let releaseRefresh!: () => void;
    const refreshGate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const authHeader = new Headers(init?.headers).get('Authorization');

      if (url === '/api/v1/auth/refresh') {
        await refreshGate;
        return createJsonResponse(200, { data: sampleSession });
      }

      if (authHeader === 'Bearer expired-token') {
        return createJsonResponse(401, { message: 'Unauthorized' });
      }

      if (url === '/api/v1/users/summary') {
        return createJsonResponse(200, { data: [{ role: 'admin', total: 1 }] });
      }

      return createJsonResponse(200, {
        data: [],
        meta: { totalData: 0, totalPage: 0, currentPage: 1, perPage: 10 }
      });
    });

    const p1 = requestJson('/users');
    const p2 = requestJson('/users/summary');
    await vi.waitFor(() => {
      expect(
        fetchMock.mock.calls.filter(([u]) => String(u) === '/api/v1/auth/refresh')
      ).toHaveLength(1);
    });
    releaseRefresh();

    await expect(Promise.all([p1, p2])).resolves.toHaveLength(2);
    expect(fetchMock.mock.calls.filter(([u]) => String(u) === '/api/v1/auth/refresh')).toHaveLength(
      1
    );
    expect(getAccessToken()).toBe('fresh-access-token');
    expect(sessionListener).toHaveBeenCalledTimes(1);
    expect(sessionListener).toHaveBeenCalledWith(sampleSession);
    unsub();
  });

  it('does not loop refresh if retried request still returns 401', async () => {
    setAccessToken('old-token', '2026-12-10T00:00:00.000Z');
    fetchMock
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(createJsonResponse(200, { data: sampleSession }))
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Still Unauthorized' }));

    await expect(requestJson('/users/1')).rejects.toMatchObject({
      status: 401,
      message: 'Still Unauthorized'
    });
    expect(fetchMock.mock.calls.filter(([u]) => String(u) === '/api/v1/auth/refresh')).toHaveLength(
      1
    );
  });

  it('clears token store and notifies unauthorized listener when refresh fails with 401', async () => {
    setAccessToken('old-token', '2026-12-10T00:00:00.000Z');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    fetchMock
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Refresh invalid' }));

    await expect(requestJson('/users')).rejects.toMatchObject({
      status: 401,
      message: 'Refresh invalid'
    });

    expect(getAccessToken()).toBeNull();
    expect(getTokenExpiredAt()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never retries 401 on auth endpoints login, refresh, or logout', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    fetchMock
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'username atau password salah' }))
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }));

    await expect(
      requestJson('/auth/login', {
        method: 'POST',
        body: { username: 'admin', password: 'wrongpassword' }
      })
    ).rejects.toMatchObject({ status: 401 });

    await expect(requestJson('/auth/refresh', { method: 'POST' })).rejects.toMatchObject({
      status: 401
    });

    await expect(requestVoid('/auth/logout', { method: 'POST' })).rejects.toMatchObject({
      status: 401
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('downloads blob with parsed Content-Disposition filename', async () => {
    setAccessToken('jwt-export', '2026-12-10T01:00:00.000Z');
    fetchMock.mockResolvedValueOnce(
      new Response('id,username\n1,admin\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="users-filtered.csv"'
        }
      })
    );

    const result = await requestBlob('/users/export', { query: { role: 'admin', q: '' } });
    expect(result.filename).toBe('users-filtered.csv');
    expect(result.blob.type).toContain('text/csv');
    expect(await result.blob.text()).toBe('id,username\n1,admin\n');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/users/export?role=admin');
  });

  it('throws ApiError on failed blob download and supports FormData and string bodies', async () => {
    fetchMock
      .mockResolvedValueOnce(createJsonResponse(403, { message: 'Forbidden' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(requestBlob('/users/export')).rejects.toMatchObject({
      status: 403,
      message: 'Forbidden'
    });

    const formData = new FormData();
    formData.append('key', 'val');
    await requestVoid('/users', { method: 'POST', body: formData });
    await requestVoid('/users', { method: 'POST', body: 'raw-text-body' });

    const secondHeaders = new Headers(fetchMock.mock.calls[1][1]?.headers);
    expect(secondHeaders.has('Content-Type')).toBe(false);
    expect(fetchMock.mock.calls[2][1]?.body).toBe('raw-text-body');
  });
});

describe('cross-tab refresh lock', () => {
  function createSharedLocks() {
    let tail: Promise<unknown> = Promise.resolve();
    return {
      request: vi.fn((_name: string, task: () => Promise<unknown>) => {
        const run = tail.then(task, task);
        tail = run.catch(() => undefined);
        return run;
      })
    };
  }

  function createRotatingServer() {
    let activeToken = 1;
    let browserCookie = 1;
    return vi.fn<typeof fetch>(async () => {
      const sentToken = browserCookie;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (sentToken !== activeToken) {
        return createJsonResponse(401, { message: 'Unauthorized' });
      }
      activeToken += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      browserCookie = activeToken;
      return createJsonResponse(200, { data: sampleSession });
    });
  }

  async function openTab() {
    vi.resetModules();
    return import('../../src/services/http-client');
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('serializes refresh across tabs so every tab sends the newest cookie', async () => {
    const locks = createSharedLocks();
    Object.defineProperty(navigator, 'locks', { configurable: true, value: locks });
    const server = createRotatingServer();
    vi.stubGlobal('fetch', server);

    const firstTab = await openTab();
    const secondTab = await openTab();
    const results = await Promise.allSettled([
      firstTab.refreshAccessTokenMutex(),
      secondTab.refreshAccessTokenMutex()
    ]);

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(server).toHaveBeenCalledTimes(2);
    expect(locks.request).toHaveBeenCalledTimes(2);
  });

  it('releases the lock after a failed refresh', async () => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: createSharedLocks() });
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockRejectedValueOnce(new TypeError('network down'))
        .mockResolvedValueOnce(createJsonResponse(200, { data: sampleSession }))
    );

    const tab = await openTab();
    await expect(tab.refreshAccessTokenMutex()).rejects.toThrow('network down');
    await expect(tab.refreshAccessTokenMutex()).resolves.toMatchObject({
      token: sampleSession.token
    });
  });

  it('still refreshes when the browser has no Web Locks support', async () => {
    vi.stubGlobal('fetch', createRotatingServer());

    const tab = await openTab();
    await expect(tab.refreshAccessTokenMutex()).resolves.toMatchObject({
      token: sampleSession.token
    });
  });
});

describe('user.service API methods', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    setAccessToken('jwt-service', '2026-12-10T01:00:00.000Z');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearAccessToken();
  });

  it('calls list, summary, detail, create, replace, patch, password, delete, and export endpoints', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createJsonResponse(200, {
          data: [sampleSession.user],
          meta: { totalData: 1, totalPage: 1, currentPage: 1, perPage: 10 }
        })
      )
      .mockResolvedValueOnce(createJsonResponse(200, { data: [{ role: 'admin', total: 1 }] }))
      .mockResolvedValueOnce(createJsonResponse(200, { data: sampleSession.user }))
      .mockResolvedValueOnce(createJsonResponse(201, { data: sampleSession.user }))
      .mockResolvedValueOnce(createJsonResponse(200, { data: sampleSession.user }))
      .mockResolvedValueOnce(createJsonResponse(200, { data: sampleSession.user }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response('id,username\n', {
          status: 200,
          headers: { 'Content-Disposition': 'attachment; filename="users-export.csv"' }
        })
      );

    await listUsers({ page: 1, limit: 10, q: 'adm', role: '' });
    await getUsersSummary();
    await getUserById(1);
    await createUser({
      name: 'Budi Santoso',
      username: 'budi.santoso',
      password: 'Password123!',
      confirm_password: 'Password123!',
      role: 'user'
    });
    await replaceUser(1, { name: 'Admin Baru', username: 'admin', role: 'admin' });
    await patchUser(1, { name: 'Admin Parsial' });
    await changeUserPassword(1, {
      password: 'PasswordBaru123!',
      confirm_password: 'PasswordBaru123!'
    });
    await deleteUser(2, { confirm_password: 'AdminPassword123!' });
    const exportResult = await exportUsersCsv({ sortBy: 'username', sortDir: 'asc' });

    expect(fetchMock).toHaveBeenCalledTimes(9);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/users?page=1&limit=10&q=adm');
    expect(fetchMock.mock.calls[3][1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[4][1]?.method).toBe('PUT');
    expect(fetchMock.mock.calls[5][1]?.method).toBe('PATCH');
    expect(fetchMock.mock.calls[6][0]).toBe('/api/v1/users/1/password');
    expect(fetchMock.mock.calls[6][1]?.method).toBe('PUT');
    expect(fetchMock.mock.calls[7][0]).toBe('/api/v1/users/2');
    expect(fetchMock.mock.calls[7][1]?.method).toBe('DELETE');
    expect(fetchMock.mock.calls[7][1]?.body).toBe(
      JSON.stringify({ confirm_password: 'AdminPassword123!' })
    );
    expect(exportResult.filename).toBe('users-export.csv');
  });
});
