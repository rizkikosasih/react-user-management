import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { StrictMode, createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../../src/contexts/AuthContext';
import { login, logout, refreshSession } from '../../src/services/auth.service';
import {
  requestJson,
  setSessionUpdater,
  setUnauthorizedHandler
} from '../../src/services/http-client';
import {
  clearAccessToken,
  getAccessToken,
  getTokenExpiredAt
} from '../../src/services/token-store';
import type { AuthSession, PublicUser } from '../../src/types/auth';

const adminUser: PublicUser = {
  id: 1,
  username: 'admin',
  name: 'Super Admin',
  role: 'admin',
  created_by: null,
  updated_by: null,
  created_at: '2026-12-10T00:00:00.000Z',
  updated_at: '2026-12-10T00:00:00.000Z',
  deleted_at: null
};

function createSession(token: string, offsetMs = 60 * 60 * 1000): AuthSession {
  return {
    token,
    expiredAt: new Date(Date.now() + offsetMs).toISOString(),
    user: adminUser
  };
}

function createJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function AuthStatusProbe() {
  const { status, user, isAuthenticated, isBootstrapping } = useAuth();
  return createElement(
    'div',
    null,
    createElement('span', { 'data-testid': 'status' }, status),
    createElement('span', { 'data-testid': 'username' }, user?.username ?? 'none'),
    createElement('span', { 'data-testid': 'auth-flag' }, String(isAuthenticated)),
    createElement('span', { 'data-testid': 'boot-flag' }, String(isBootstrapping))
  );
}

describe('auth.service', () => {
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
    clearAccessToken();
  });

  it('logs in, stores access token in memory, and notifies session subscriber', async () => {
    const session = createSession('login-jwt');
    const updater = vi.fn();
    setSessionUpdater(updater);
    fetchMock.mockResolvedValueOnce(createJsonResponse(200, { data: session }));

    const result = await login({ username: 'admin', password: 'AdminPassword123!' });

    expect(result).toEqual(session);
    expect(getAccessToken()).toBe('login-jwt');
    expect(getTokenExpiredAt()).toBe(session.expiredAt);
    expect(updater).toHaveBeenCalledWith(session);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include'
      })
    );
  });

  it('shares a single refresh mutex across concurrent refreshSession calls', async () => {
    const session = createSession('rotated-jwt');
    let releaseRefresh!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });

    fetchMock.mockImplementation(async () => {
      await gate;
      return createJsonResponse(200, { data: session });
    });

    const first = refreshSession();
    const second = refreshSession();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    releaseRefresh();

    const [s1, s2] = await Promise.all([first, second]);
    expect(s1).toEqual(session);
    expect(s2).toEqual(session);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clears access token on logout even when network request fails', async () => {
    const session = createSession('active-jwt');
    fetchMock.mockResolvedValueOnce(createJsonResponse(200, { data: session }));
    await login({ username: 'admin', password: 'AdminPassword123!' });
    expect(getAccessToken()).toBe('active-jwt');

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(logout()).resolves.toBeUndefined();
    expect(getAccessToken()).toBeNull();
    expect(getTokenExpiredAt()).toBeNull();
  });
});

describe('AuthContext lifecycle and proactive refresh timer', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearAccessToken();
    setSessionUpdater(null);
    setUnauthorizedHandler(null);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clearAccessToken();
  });

  it('throws clear error when useAuth is used outside AuthProvider', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth harus digunakan di dalam AuthProvider'
    );
  });

  it('deduplicates bootstrap refresh under React StrictMode and authenticates', async () => {
    const session = createSession('strict-jwt');
    fetchMock.mockResolvedValue(createJsonResponse(200, { data: session }));

    render(
      createElement(
        StrictMode,
        null,
        createElement(AuthProvider, null, createElement(AuthStatusProbe))
      )
    );

    expect(screen.getByTestId('status')).toHaveTextContent('bootstrapping');

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });

    expect(screen.getByTestId('username')).toHaveTextContent('admin');
    expect(screen.getByTestId('auth-flag')).toHaveTextContent('true');
    expect(screen.getByTestId('boot-flag')).toHaveTextContent('false');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/auth/refresh');
  });

  it('transitions to unauthenticated when bootstrap refresh returns 401', async () => {
    fetchMock.mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }));

    render(createElement(AuthProvider, null, createElement(AuthStatusProbe)));

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    });
    expect(screen.getByTestId('username')).toHaveTextContent('none');
  });

  it('schedules proactive refresh 2 minutes before expiredAt and clears timer on logout or unmount', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T00:00:00.000Z'));

    fetchMock
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(
        createJsonResponse(200, { data: createSession('login-token', 5 * 60 * 1000) })
      )
      .mockResolvedValueOnce(
        createJsonResponse(200, { data: createSession('proactive-token', 10 * 60 * 1000) })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(AuthProvider, null, children);
    const { result, unmount } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('unauthenticated');

    await act(async () => {
      await result.current.login({ username: 'admin', password: 'AdminPassword123!' });
    });
    expect(result.current.status).toBe('authenticated');
    expect(getAccessToken()).toBe('login-token');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    });
    expect(getAccessToken()).toBe('login-token');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60 * 1000);
    });
    expect(getAccessToken()).toBe('proactive-token');

    act(() => {
      result.current.syncCurrentUser({ ...adminUser, name: 'Admin Baru' });
    });
    expect(result.current.user?.name).toBe('Admin Baru');

    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(getAccessToken()).toBeNull();

    const callsAfterLogout = fetchMock.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    });
    expect(fetchMock.mock.calls.length).toBe(callsAfterLogout);

    unmount();
  });

  it('handles short expiration lead time and external unauthorized resets cleanly', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T00:00:00.000Z'));

    fetchMock
      .mockResolvedValueOnce(
        createJsonResponse(200, { data: createSession('short-token', 60 * 1000) })
      )
      .mockResolvedValueOnce(
        createJsonResponse(200, { data: createSession('renewed-token', 10 * 60 * 1000) })
      )
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(createJsonResponse(401, { message: 'Unauthorized' }));

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(AuthProvider, null, children);
    const { result, unmount } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('authenticated');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30 * 1000);
    });
    expect(getAccessToken()).toBe('renewed-token');

    await act(async () => {
      await expect(requestJson('/users')).rejects.toMatchObject({ status: 401 });
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(getAccessToken()).toBeNull();

    unmount();
  });
});
