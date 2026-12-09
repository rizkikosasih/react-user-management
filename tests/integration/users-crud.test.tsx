import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  created_at: '2026-12-01T08:00:00.000Z',
  updated_at: '2026-12-01T08:00:00.000Z',
  deleted_at: null
};

const targetMember: PublicUser = {
  id: 2,
  username: 'siti.rahma',
  name: 'Siti Rahma',
  role: 'user',
  created_by: 1,
  updated_by: null,
  created_at: '2026-12-05T10:30:00.000Z',
  updated_at: '2026-12-06T11:00:00.000Z',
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
    token: `jwt-${user.id}`,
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

describe('users CRUD integration', () => {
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

  it('creates user in drawer with 400 validation, 409 conflict, and 201 success', async () => {
    let usersList: PublicUser[] = [adminActor, targetMember];
    let createAttempt = 0;

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(adminActor) });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 1 },
            { role: 'user', total: usersList.length - 1 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users') && method === 'GET') {
        return jsonResponse(200, {
          data: usersList,
          meta: { totalData: usersList.length, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      if (url === '/api/v1/users' && method === 'POST') {
        createAttempt += 1;
        if (createAttempt === 1) {
          return jsonResponse(400, {
            message: 'Invalid Input',
            validations: { name: 'Nama ditolak oleh server' }
          });
        }
        if (createAttempt === 2) {
          return jsonResponse(409, { message: 'Username sudah digunakan' });
        }
        const newUser: PublicUser = {
          id: 3,
          username: 'ahmad.fauzi',
          name: 'Ahmad Fauzi',
          role: 'user',
          created_by: 1,
          updated_by: null,
          created_at: '2026-12-10T10:00:00.000Z',
          updated_at: '2026-12-10T10:00:00.000Z',
          deleted_at: null
        };
        usersList = [...usersList, newUser];
        return jsonResponse(201, { data: newUser });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderWithRoute('/users');

    expect(await screen.findByRole('heading', { name: 'Daftar Pengguna' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tambah Pengguna/i }));

    const dialog = await screen.findByRole('dialog', { name: 'Tambah Pengguna' });
    await user.type(within(dialog).getByLabelText(/Nama lengkap/i), 'Ahmad Fauzi');
    await user.type(within(dialog).getByLabelText(/Username/i), 'ahmad.fauzi');
    await user.type(within(dialog).getByLabelText(/^Kata sandi/i), 'PasswordBaru123!');
    await user.type(within(dialog).getByLabelText(/Konfirmasi kata sandi/i), 'PasswordBaru123!');
    await user.click(within(dialog).getByRole('button', { name: 'Simpan Pengguna' }));

    const confirmCreateCancel = await screen.findByRole('dialog', {
      name: 'Konfirmasi Tambah Pengguna'
    });
    await user.click(within(confirmCreateCancel).getByRole('button', { name: 'Batal' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Konfirmasi Tambah Pengguna' })
      ).not.toBeInTheDocument();
    });

    await user.click(within(dialog).getByRole('button', { name: 'Simpan Pengguna' }));
    const confirmCreateFirst = await screen.findByRole('dialog', {
      name: 'Konfirmasi Tambah Pengguna'
    });
    await user.click(within(confirmCreateFirst).getByRole('button', { name: 'Ya, Tambahkan' }));

    expect(await within(dialog).findByText('Nama ditolak oleh server')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Simpan Pengguna' }));
    const confirmCreateSecond = await screen.findByRole('dialog', {
      name: 'Konfirmasi Tambah Pengguna'
    });
    await user.click(within(confirmCreateSecond).getByRole('button', { name: 'Ya, Tambahkan' }));
    expect(await within(dialog).findByText('Username sudah digunakan')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Simpan Pengguna' }));
    const confirmCreateThird = await screen.findByRole('dialog', {
      name: 'Konfirmasi Tambah Pengguna'
    });
    await user.click(within(confirmCreateThird).getByRole('button', { name: 'Ya, Tambahkan' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Tambah Pengguna' })).not.toBeInTheDocument();
    });
    expect(await screen.findByText('Pengguna ditambahkan')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(await within(table).findByText('Ahmad Fauzi')).toBeInTheDocument();
  });

  it('prevents self deletion, maps 400 confirm_password error, and soft-deletes another user', async () => {
    let usersList: PublicUser[] = [adminActor, targetMember];

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(adminActor) });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 1 },
            { role: 'user', total: usersList.length - 1 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users?') && method === 'GET') {
        return jsonResponse(200, {
          data: usersList,
          meta: { totalData: usersList.length, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      if (url === '/api/v1/users/2' && method === 'DELETE') {
        const parsed = JSON.parse(String(init?.body ?? '{}')) as { confirm_password?: string };
        if (parsed.confirm_password !== 'AdminPassword123!') {
          return jsonResponse(400, {
            message: 'Invalid Input',
            validations: { confirm_password: 'Kata sandi admin tidak sesuai' }
          });
        }
        usersList = usersList.filter((item) => item.id !== 2);
        return new Response(null, { status: 204 });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderWithRoute('/users');

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Siti Rahma')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Hapus Admin Utama' })).not.toBeInTheDocument();

    const targetDeleteButtons = screen.getAllByRole('button', { name: 'Hapus Siti Rahma' });
    await user.click(targetDeleteButtons[0]);

    const modal = await screen.findByRole('dialog', { name: 'Hapus Pengguna' });
    const confirmInput = within(modal).getByLabelText(/Konfirmasi kata sandi admin/i);
    await user.type(confirmInput, 'SalahPassword123!');
    await user.click(within(modal).getByRole('button', { name: 'Hapus Pengguna' }));

    expect(await within(modal).findByText('Kata sandi admin tidak sesuai')).toBeInTheDocument();

    await user.clear(confirmInput);
    await user.type(confirmInput, 'AdminPassword123!');
    await user.click(within(modal).getByRole('button', { name: 'Hapus Pengguna' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Hapus Pengguna' })).not.toBeInTheDocument();
    });
    expect(await screen.findByText('Pengguna dihapus')).toBeInTheDocument();
    expect(screen.queryByText('Siti Rahma')).not.toBeInTheDocument();
  });

  it('allows regular user to PATCH profile without sending role and change password cleanly', async () => {
    let currentMember: PublicUser = { ...targetMember };
    let patchPayloadReceived: unknown = null;

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(currentMember) });
      }
      if (url === '/api/v1/users/2' && method === 'GET') {
        return jsonResponse(200, { data: currentMember });
      }
      if (url === '/api/v1/users/2' && method === 'PATCH') {
        patchPayloadReceived = JSON.parse(String(init?.body ?? '{}'));
        const body = patchPayloadReceived as { name?: string };
        currentMember = { ...currentMember, name: body.name ?? currentMember.name };
        return jsonResponse(200, { data: currentMember });
      }
      if (url === '/api/v1/users/2/password' && method === 'PUT') {
        return new Response(null, { status: 204 });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderWithRoute('/profile');

    expect(await screen.findByRole('heading', { name: 'Profil Saya' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simpan Profil' }));
    expect(await screen.findByText('Tidak ada perubahan data untuk disimpan.')).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Nama lengkap/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Siti Rahmawati');
    await user.click(screen.getByRole('button', { name: 'Simpan Profil' }));

    const profileConfirmCancel = await screen.findByRole('dialog', {
      name: 'Konfirmasi Perubahan Profil'
    });
    await user.click(within(profileConfirmCancel).getByRole('button', { name: 'Batal' }));
    expect(patchPayloadReceived).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Simpan Profil' }));
    const profileConfirmDialog = await screen.findByRole('dialog', {
      name: 'Konfirmasi Perubahan Profil'
    });
    await user.click(
      within(profileConfirmDialog).getByRole('button', { name: 'Ya, Simpan Perubahan' })
    );

    expect(await screen.findByText('Profil disimpan')).toBeInTheDocument();
    expect(patchPayloadReceived).toEqual({ name: 'Siti Rahmawati' });
    expect(patchPayloadReceived).not.toHaveProperty('role');
    expect(screen.getAllByText('Siti Rahmawati').length).toBeGreaterThan(0);

    await user.type(screen.getByLabelText(/^Kata sandi baru/i), 'lemah123');
    await user.type(screen.getByLabelText(/Konfirmasi kata sandi baru/i), 'lemah123');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi' }));
    expect(
      await screen.findByText('Kata sandi harus mengandung minimal 1 huruf besar')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Konfirmasi Ubah Kata Sandi' })
    ).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Kata sandi baru/i));
    await user.clear(screen.getByLabelText(/Konfirmasi kata sandi baru/i));
    await user.type(screen.getByLabelText(/^Kata sandi baru/i), 'SandiBaru999!');
    await user.type(screen.getByLabelText(/Konfirmasi kata sandi baru/i), 'SandiBaru999!');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi' }));

    const passwordConfirmDialog = await screen.findByRole('dialog', {
      name: 'Konfirmasi Ubah Kata Sandi'
    });
    await user.click(
      within(passwordConfirmDialog).getByRole('button', { name: 'Ya, Ubah Kata Sandi' })
    );

    expect(await screen.findByText('Kata sandi diubah')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Kata sandi baru/i)).toHaveValue('');
  });

  it('allows admin to edit user role, sync own session, and handle 404 detail cleanly', async () => {
    let currentAdmin: PublicUser = { ...adminActor };

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(currentAdmin) });
      }
      if (url === '/api/v1/users/1' && method === 'GET') {
        return jsonResponse(200, { data: currentAdmin });
      }
      if (url === '/api/v1/users/1' && (method === 'PATCH' || method === 'PUT')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          name?: string;
          username?: string;
          role?: 'admin' | 'user';
        };
        currentAdmin = {
          ...currentAdmin,
          name: body.name ?? currentAdmin.name,
          username: body.username ?? currentAdmin.username,
          role: body.role ?? currentAdmin.role
        };
        return jsonResponse(200, { data: currentAdmin });
      }
      if (url === '/api/v1/users/404' && method === 'GET') {
        return jsonResponse(404, { message: 'User tidak ditemukan' });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    const adminProfileRender = renderWithRoute('/users/1');

    expect(await screen.findByDisplayValue('Admin Utama')).toBeInTheDocument();
    expect(screen.getByLabelText(/Peran/i)).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Nama lengkap/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Super Administrator');
    await user.click(screen.getByRole('button', { name: 'Simpan Profil' }));

    const confirmOwnProfile = await screen.findByRole('dialog', {
      name: 'Konfirmasi Perubahan Profil'
    });
    await user.click(
      within(confirmOwnProfile).getByRole('button', { name: 'Ya, Simpan Perubahan' })
    );

    expect(await screen.findByText('Profil disimpan')).toBeInTheDocument();
    expect(screen.getAllByText('Super Administrator').length).toBeGreaterThan(0);
    adminProfileRender.unmount();

    renderWithRoute('/users/404');
    expect(await screen.findByText('Pengguna tidak ditemukan')).toBeInTheDocument();
  });

  it('uses PUT when admin replaces all profile fields and allows deleting target from detail page', async () => {
    let detailUser: PublicUser = { ...targetMember };
    let putCalled = false;

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(adminActor) });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, { data: [{ role: 'admin', total: 1 }] });
      }
      if (url.startsWith('/api/v1/users?') && method === 'GET') {
        return jsonResponse(200, {
          data: [adminActor],
          meta: { totalData: 1, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      if (url === '/api/v1/users/2' && method === 'GET') {
        return jsonResponse(200, { data: detailUser });
      }
      if (url === '/api/v1/users/2' && method === 'PUT') {
        putCalled = true;
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          name: string;
          username: string;
          role: 'admin' | 'user';
        };
        detailUser = { ...detailUser, ...body };
        return jsonResponse(200, { data: detailUser });
      }
      if (url === '/api/v1/users/2' && method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderWithRoute('/users/2');

    expect(await screen.findByRole('heading', { name: 'Detail Pengguna' })).toBeInTheDocument();
    const nameInput = screen.getByLabelText(/Nama lengkap/i);
    const usernameInput = screen.getByLabelText(/Username/i);
    const roleSelect = screen.getByLabelText(/Peran/i);

    await user.clear(nameInput);
    await user.type(nameInput, 'Siti Admin Baru');
    await user.clear(usernameInput);
    await user.type(usernameInput, 'siti.admin');
    await user.selectOptions(roleSelect, 'admin');
    await user.click(screen.getByRole('button', { name: 'Simpan Profil' }));

    const confirmAdminPut = await screen.findByRole('dialog', {
      name: 'Konfirmasi Perubahan Profil'
    });
    await user.click(within(confirmAdminPut).getByRole('button', { name: 'Ya, Simpan Perubahan' }));

    expect(await screen.findByText('Profil disimpan')).toBeInTheDocument();
    expect(putCalled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Hapus Pengguna' }));
    const modal = await screen.findByRole('dialog', { name: 'Hapus Pengguna' });
    await user.type(
      within(modal).getByLabelText(/Konfirmasi kata sandi admin/i),
      'AdminPassword123!'
    );
    await user.click(within(modal).getByRole('button', { name: 'Hapus Pengguna' }));

    expect(await screen.findByRole('heading', { name: 'Daftar Pengguna' })).toBeInTheDocument();
  });

  it('handles 409 conflict on profile edit, 400 validation on password change, and 500 detail retry', async () => {
    let failDetailOnce = true;

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession(targetMember) });
      }
      if (url === '/api/v1/users/2' && method === 'GET') {
        if (failDetailOnce) {
          failDetailOnce = false;
          return jsonResponse(500, { message: 'Internal Server Error' });
        }
        return jsonResponse(200, { data: targetMember });
      }
      if (url === '/api/v1/users/2' && method === 'PATCH') {
        return jsonResponse(409, { message: 'Username sudah digunakan' });
      }
      if (url === '/api/v1/users/2/password' && method === 'PUT') {
        return jsonResponse(400, {
          message: 'Invalid Input',
          validations: { password: 'Kata sandi terlalu lemah' }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderWithRoute('/profile');

    expect(await screen.findByText('Detail pengguna gagal dimuat')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Coba Lagi' }));

    const usernameInput = await screen.findByLabelText(/Username/i);
    await user.clear(usernameInput);
    await user.type(usernameInput, 'admin.utama');
    await user.click(screen.getByRole('button', { name: 'Simpan Profil' }));
    const confirmErrProfile = await screen.findByRole('dialog', {
      name: 'Konfirmasi Perubahan Profil'
    });
    await user.click(
      within(confirmErrProfile).getByRole('button', { name: 'Ya, Simpan Perubahan' })
    );
    expect(await screen.findByText('Username sudah digunakan')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Kata sandi baru/i), 'SandiBaru123!');
    await user.type(screen.getByLabelText(/Konfirmasi kata sandi baru/i), 'SandiBaru123!');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi' }));
    const confirmErrPassword = await screen.findByRole('dialog', {
      name: 'Konfirmasi Ubah Kata Sandi'
    });
    await user.click(
      within(confirmErrPassword).getByRole('button', { name: 'Ya, Ubah Kata Sandi' })
    );
    expect(await screen.findByText('Kata sandi terlalu lemah')).toBeInTheDocument();
  });
});
