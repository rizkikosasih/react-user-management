import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders, AppRoutes } from '../../src/App';
import { setSessionUpdater, setUnauthorizedHandler } from '../../src/services/http-client';
import { clearAccessToken, getAccessToken } from '../../src/services/token-store';
import type { AuthSession, PublicUser } from '../../src/types/auth';

const adminActor: PublicUser = {
  id: 1,
  username: 'admin.utama',
  name: 'Admin Utama',
  role: 'admin',
  created_by: null,
  updated_by: null,
  created_at: '2026-12-10T00:00:00.000Z',
  updated_at: '2026-12-10T00:00:00.000Z',
  deleted_at: null
};

const regularActor: PublicUser = {
  id: 12,
  username: 'budi.santoso',
  name: 'Budi Santoso',
  role: 'user',
  created_by: 1,
  updated_by: null,
  created_at: '2026-12-10T00:00:00.000Z',
  updated_at: '2026-12-10T00:00:00.000Z',
  deleted_at: null
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function createSession(user: PublicUser, token = 'jwt-token'): AuthSession {
  return {
    token,
    expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user
  };
}

function renderApp(initialEntries: string[] = ['/login'], useCustomQueryClient = true) {
  const queryClient = useCustomQueryClient
    ? new QueryClient({
        defaultOptions: {
          queries: { retry: false },
          mutations: { retry: false }
        }
      })
    : undefined;

  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppProviders queryClient={queryClient}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('login and session integration', () => {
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

  it('validates login fields locally before sending request', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }));
    const user = userEvent.setup();
    renderApp(['/login']);

    await screen.findByRole('heading', { name: 'Masuk ke Sistem' });
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Username wajib diisi')).toBeInTheDocument();
    expect(screen.getByText('Kata sandi wajib diisi')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Username/i), 'ab');
    await user.type(screen.getByLabelText(/^Kata sandi/i), '12345');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Username minimal 4 karakter')).toBeInTheDocument();
    expect(screen.getByText('Kata sandi minimal 8 karakter')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('displays 401 credential failure, 429 rate limit, and 400 field validations', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(jsonResponse(401, { message: 'username atau password salah' }))
      .mockResolvedValueOnce(
        jsonResponse(429, { message: 'Terlalu banyak permintaan, coba lagi nanti' })
      )
      .mockResolvedValueOnce(
        jsonResponse(400, {
          message: 'Invalid Input',
          validations: { username: 'Username diblokir sementara' }
        })
      );

    const user = userEvent.setup();
    renderApp(['/login']);

    await screen.findByRole('heading', { name: 'Masuk ke Sistem' });
    await user.type(screen.getByLabelText(/Username/i), 'admin.utama');
    await user.type(screen.getByLabelText(/^Kata sandi/i), 'PasswordSalah123!');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Username atau kata sandi salah.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(
      await screen.findByText('Terlalu banyak permintaan. Coba lagi beberapa saat lagi.')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(await screen.findByText('Username diblokir sementara')).toBeInTheDocument();

    const togglePasswordButton = screen.getByRole('button', { name: 'Tampilkan kata sandi' });
    await user.click(togglePasswordButton);
    expect(screen.getByLabelText(/^Kata sandi/i)).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Sembunyikan kata sandi' }));
    expect(screen.getByLabelText(/^Kata sandi/i)).toHaveAttribute('type', 'password');
  });

  it('redirects back to original protected location after admin logs in', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(401, { message: 'Unauthorized' });
      }
      if (url === '/api/v1/auth/login') {
        return jsonResponse(200, { data: createSession(adminActor, 'redirect-jwt') });
      }
      if (url === '/api/v1/users/1') {
        return jsonResponse(200, { data: adminActor });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderApp(['/users/1']);

    expect(await screen.findByRole('heading', { name: 'Masuk ke Sistem' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Username/i), 'admin.utama');
    await user.type(screen.getByLabelText(/^Kata sandi/i), 'AdminPassword123!');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('heading', { name: 'Profil Saya' })).toBeInTheDocument();
  });

  it('authenticates admin to /users, supports mobile drawer toggle, and logs out', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(401, { message: 'Unauthorized' });
      }
      if (url === '/api/v1/auth/login') {
        return jsonResponse(200, { data: createSession(adminActor, 'admin-jwt') });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 2 },
            { role: 'user', total: 8 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users')) {
        return jsonResponse(200, {
          data: [adminActor],
          meta: { totalData: 1, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      if (url === '/api/v1/auth/logout') {
        return new Response(null, { status: 204 });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await screen.findByRole('heading', { name: 'Masuk ke Sistem' });
    await user.type(screen.getByLabelText(/Username/i), 'admin.utama');
    await user.type(screen.getByLabelText(/^Kata sandi/i), 'AdminPassword123!');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('heading', { name: 'Daftar Pengguna' })).toBeInTheDocument();
    expect(getAccessToken()).toBe('admin-jwt');

    const menuButton = screen.getByRole('button', { name: 'Menu navigasi' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Menu navigasi' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    });

    const logoutButtons = screen.getAllByRole('button', { name: 'Keluar' });
    await user.click(logoutButtons[0]);

    expect(await screen.findByRole('heading', { name: 'Masuk ke Sistem' })).toBeInTheDocument();
    expect(getAccessToken()).toBeNull();
  });

  it('redirects regular user login to /profile and preserves bootstrap session via cookie refresh', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(401, { message: 'Unauthorized' });
      }
      if (url === '/api/v1/auth/login') {
        return jsonResponse(200, { data: createSession(regularActor, 'user-jwt') });
      }
      if (url === `/api/v1/users/${regularActor.id}`) {
        return jsonResponse(200, { data: regularActor });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await screen.findByRole('heading', { name: 'Masuk ke Sistem' });
    await user.type(screen.getByLabelText(/Username/i), 'budi.santoso');
    await user.type(screen.getByLabelText(/^Kata sandi/i), 'UserPassword123!');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('heading', { name: 'Profil Saya' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Budi Santoso')).toBeInTheDocument();
  });

  it('restores authenticated admin session on reload via /auth/refresh and handles 404 route', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(adminActor, 'boot-jwt') });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, { data: [{ role: 'admin', total: 1 }] });
      }
      if (url.startsWith('/api/v1/users')) {
        return jsonResponse(200, {
          data: [adminActor],
          meta: { totalData: 1, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    renderApp(['/'], false);
    expect(screen.getByLabelText('Memeriksa sesi pengguna')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Daftar Pengguna' })).toBeInTheDocument();
    expect(getAccessToken()).toBe('boot-jwt');

    renderApp(['/halaman-tidak-ada']);
    expect(
      await screen.findByRole('heading', { name: 'Halaman tidak ditemukan' })
    ).toBeInTheDocument();
  });

  it('retries once for 5xx queries and does not retry 4xx queries in default AppProviders', async () => {
    let summaryAttempts = 0;

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(adminActor, 'retry-jwt') });
      }
      if (url === '/api/v1/users/summary') {
        summaryAttempts += 1;
        if (summaryAttempts === 1) {
          return jsonResponse(500, { message: 'Temporary error' });
        }
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 2 },
            { role: 'user', total: 1 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users')) {
        return jsonResponse(400, { message: 'Bad Request' });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    renderApp(['/users'], false);

    const summarySection = await screen.findByRole(
      'region',
      { name: 'Ringkasan pengguna aktif' },
      { timeout: 3000 }
    );
    expect(within(summarySection).getByText('3')).toBeInTheDocument();
    expect(summaryAttempts).toBe(2);
    expect(await screen.findByText('Daftar pengguna gagal dimuat')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([u]) => String(u).startsWith('/api/v1/users?'))
    ).toHaveLength(1);
  });
});
