import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders, AppRoutes } from '../../src/App';
import { setSessionUpdater, setUnauthorizedHandler } from '../../src/services/http-client';
import { clearAccessToken } from '../../src/services/token-store';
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

function createSession(user: PublicUser): AuthSession {
  return {
    token: `jwt-${user.role}`,
    expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user
  };
}

function renderWithRoute(route: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });

  return render(
    <MemoryRouter initialEntries={[route]}>
      <AppProviders queryClient={queryClient}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('RBAC guards and FGAC visibility', () => {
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

  it('redirects unauthenticated visitors from /users to /login', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }));

    renderWithRoute('/users');
    expect(await screen.findByRole('heading', { name: 'Masuk ke Sistem' })).toBeInTheDocument();
  });

  it('redirects regular user away from /users and hides admin navigation, controls, and role select', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(regularActor) });
      }
      if (url === `/api/v1/users/${regularActor.id}`) {
        return jsonResponse(200, { data: regularActor });
      }
      return jsonResponse(403, { message: 'Forbidden' });
    });

    renderWithRoute('/users');

    expect(await screen.findByRole('heading', { name: 'Profil Saya' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Daftar Pengguna' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tambah Pengguna/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ekspor CSV/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hapus/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Peran/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Kembali ke Daftar Pengguna/i })
    ).not.toBeInTheDocument();
  });

  it('blocks regular user from accessing another user detail route and redirects to /profile', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(regularActor) });
      }
      if (url === `/api/v1/users/${regularActor.id}`) {
        return jsonResponse(200, { data: regularActor });
      }
      return jsonResponse(403, { message: 'Forbidden' });
    });

    renderWithRoute('/users/999');

    expect(await screen.findByRole('heading', { name: 'Profil Saya' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith('/api/v1/users/999', expect.anything());
  });

  it('redirects authenticated admin away from /login to /users and shows not found state on invalid user id', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(adminActor) });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, { data: [{ role: 'admin', total: 1 }] });
      }
      if (url.startsWith('/api/v1/users?')) {
        return jsonResponse(200, {
          data: [adminActor],
          meta: { totalData: 1, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      return jsonResponse(404, { message: 'User tidak ditemukan' });
    });

    const firstRender = renderWithRoute('/login');
    expect(await screen.findByRole('heading', { name: 'Daftar Pengguna' })).toBeInTheDocument();
    firstRender.unmount();

    renderWithRoute('/users/bukan-angka');
    expect(
      await screen.findByRole('heading', { name: 'Pengguna tidak ditemukan' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kembali ke Daftar Pengguna' })).toHaveAttribute(
      'href',
      '/users'
    );
  });
});
