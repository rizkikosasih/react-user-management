import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

const secondUser: PublicUser = {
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

function createSession(): AuthSession {
  return {
    token: 'dashboard-jwt',
    expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: adminActor
  };
}

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });

  return render(
    <MemoryRouter initialEntries={['/users']}>
      <AppProviders queryClient={queryClient}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('users dashboard integration', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearAccessToken();
    setSessionUpdater(null);
    setUnauthorizedHandler(null);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    clearAccessToken();
  });

  it('loads summary cards and navigates pagination pages', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession() });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 2 },
            { role: 'user', total: 118 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users')) {
        const parsed = new URL(url, 'http://localhost');
        const currentPage = Number(parsed.searchParams.get('page') ?? '1');
        const perPage = Number(parsed.searchParams.get('limit') ?? '10');
        return jsonResponse(200, {
          data: [adminActor, secondUser],
          meta: {
            totalData: 120,
            totalPage: Math.ceil(120 / perPage),
            currentPage,
            perPage
          }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByRole('heading', { name: 'Daftar Pengguna' })).toBeInTheDocument();
    const summarySection = await screen.findByRole('region', {
      name: 'Ringkasan pengguna aktif'
    });
    expect(within(summarySection).getByText('120')).toBeInTheDocument();
    expect(within(summarySection).getByText('2')).toBeInTheDocument();
    expect(within(summarySection).getByText('118')).toBeInTheDocument();
    expect(screen.getByText('Menampilkan 1-10 dari 120 pengguna')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([u]) => String(u).includes('/api/v1/users?page=2&limit=10'))
      ).toBe(true);
    });
    expect(screen.getByText('Menampilkan 11-20 dari 120 pengguna')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Halaman 12' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([u]) => String(u).includes('/api/v1/users?page=12&limit=10'))
      ).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: 'Sebelumnya' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([u]) => String(u).includes('/api/v1/users?page=11&limit=10'))
      ).toBe(true);
    });
  }, 10000);

  it('sorts columns with aria-sort and resets page when changing limit', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession() });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 2 },
            { role: 'user', total: 23 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users')) {
        const parsed = new URL(url, 'http://localhost');
        const currentPage = Number(parsed.searchParams.get('page') ?? '1');
        const perPage = Number(parsed.searchParams.get('limit') ?? '10');
        return jsonResponse(200, {
          data: [adminActor, secondUser],
          meta: {
            totalData: 25,
            totalPage: Math.ceil(25 / perPage),
            currentPage,
            perPage
          }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderDashboard();

    const table = await screen.findByRole('table');
    const nameHeader = within(table).getByRole('columnheader', { name: /Nama/i });
    expect(nameHeader).toHaveAttribute('aria-sort', 'none');

    await user.click(within(nameHeader).getByRole('button', { name: /Nama/i }));
    await waitFor(() => {
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    });
    expect(
      fetchMock.mock.calls.some(([u]) => {
        const parsed = new URL(String(u), 'http://localhost');
        return (
          parsed.pathname === '/api/v1/users' &&
          parsed.searchParams.get('page') === '1' &&
          parsed.searchParams.get('limit') === '10' &&
          parsed.searchParams.get('status') === 'active' &&
          parsed.searchParams.get('sortBy') === 'name' &&
          parsed.searchParams.get('sortDir') === 'asc'
        );
      })
    ).toBe(true);

    await user.click(within(nameHeader).getByRole('button', { name: /Nama/i }));
    await waitFor(() => {
      expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    });

    await user.selectOptions(screen.getByLabelText('Baris per halaman'), '25');
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('page=1&limit=25'))).toBe(true);
    });
  }, 10000);

  it('applies debounced search, role filter, date range validation, and CSV export download', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:users-export-url');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession() });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 1 },
            { role: 'user', total: 1 }
          ]
        });
      }
      if (url.startsWith('/api/v1/users/export')) {
        return new Response('id,username,name\n2,siti.rahma,Siti Rahma\n', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="users-export.csv"'
          }
        });
      }
      if (url.startsWith('/api/v1/users')) {
        return jsonResponse(200, {
          data: [adminActor, secondUser],
          meta: { totalData: 2, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderDashboard();

    await screen.findByRole('table');

    await user.type(screen.getByLabelText('Cari pengguna'), 'siti');
    await waitFor(
      () => {
        expect(
          fetchMock.mock.calls.some(([u]) => {
            const parsed = new URL(String(u), 'http://localhost');
            return (
              parsed.pathname === '/api/v1/users' &&
              parsed.searchParams.get('page') === '1' &&
              parsed.searchParams.get('limit') === '10' &&
              parsed.searchParams.get('q') === 'siti'
            );
          })
        ).toBe(true);
      },
      { timeout: 1500 }
    );

    await user.selectOptions(screen.getByLabelText('Peran'), 'user');
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([u]) => {
          const parsed = new URL(String(u), 'http://localhost');
          return (
            parsed.pathname === '/api/v1/users' &&
            parsed.searchParams.get('page') === '1' &&
            parsed.searchParams.get('limit') === '10' &&
            parsed.searchParams.get('q') === 'siti' &&
            parsed.searchParams.get('role') === 'user' &&
            parsed.searchParams.get('status') === 'active'
          );
        })
      ).toBe(true);
    });

    const fromInput = screen.getByLabelText('Dari tanggal');
    const toInput = screen.getByLabelText('Sampai tanggal');

    fireEvent.change(fromInput, { target: { value: '2026-12-10' } });
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('createdFrom=2026-12-10'))).toBe(
        true
      );
    });

    const callsBeforeInvalidDate = fetchMock.mock.calls.length;
    fireEvent.change(toInput, { target: { value: '2026-12-01' } });

    expect(
      await screen.findByText('Tanggal akhir tidak boleh lebih awal dari tanggal awal')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ekspor CSV/i })).toBeDisabled();
    expect(fetchMock.mock.calls.length).toBe(callsBeforeInvalidDate);

    fireEvent.change(toInput, { target: { value: '2026-12-15' } });
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([u]) =>
          String(u).includes('createdFrom=2026-12-10&createdTo=2026-12-15')
        )
      ).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: /Ekspor CSV/i }));
    await waitFor(() => {
      const exportCall = fetchMock.mock.calls.find(([u]) =>
        String(u).startsWith('/api/v1/users/export')
      );
      expect(exportCall).toBeDefined();
      const exportUrl = String(exportCall?.[0]);
      expect(exportUrl).toContain('q=siti');
      expect(exportUrl).toContain('role=user');
      expect(exportUrl).toContain('status=active');
      expect(exportUrl).toContain('createdFrom=2026-12-10');
      expect(exportUrl).toContain('createdTo=2026-12-15');
      expect(exportUrl).toContain('sortBy=created_at');
      expect(exportUrl).toContain('sortDir=desc');
    });
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:users-export-url');
    expect(await screen.findByText('Ekspor selesai')).toBeInTheDocument();
  });

  it('shows distinct empty states and recovers from summary, list, and export errors', async () => {
    let failSummary = true;
    let failList = true;
    let returnEmpty = true;

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession() });
      }
      if (url === '/api/v1/users/summary') {
        if (failSummary) {
          return jsonResponse(500, { message: 'Internal Server Error' });
        }
        return jsonResponse(200, { data: [] });
      }
      if (url.startsWith('/api/v1/users/export')) {
        return jsonResponse(500, { message: 'Internal Server Error' });
      }
      if (url.startsWith('/api/v1/users')) {
        if (failList) {
          return jsonResponse(500, { message: 'Internal Server Error' });
        }
        return jsonResponse(200, {
          data: returnEmpty ? [] : [adminActor],
          meta: {
            totalData: returnEmpty ? 0 : 1,
            totalPage: returnEmpty ? 0 : 1,
            currentPage: 1,
            perPage: 10
          }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('Ringkasan pengguna gagal dimuat')).toBeInTheDocument();
    expect(await screen.findByText('Daftar pengguna gagal dimuat')).toBeInTheDocument();

    failSummary = false;
    failList = false;
    await user.click(screen.getByRole('button', { name: 'Muat Ulang' }));
    await user.click(screen.getByRole('button', { name: 'Coba Lagi' }));

    expect(await screen.findByText('Belum ada pengguna aktif')).toBeInTheDocument();
    expect(screen.getByText('Menampilkan 0 dari 0 pengguna')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ekspor CSV/i }));
    expect(await screen.findByText('Ekspor gagal')).toBeInTheDocument();

    returnEmpty = true;
    await user.selectOptions(screen.getByLabelText('Peran'), 'admin');
    expect(await screen.findByText('Tidak ada pengguna yang cocok')).toBeInTheDocument();

    returnEmpty = false;
    const resetButtons = screen.getAllByRole('button', { name: 'Reset Filter' });
    await user.click(resetButtons[resetButtons.length - 1]);

    const restoredTable = await screen.findByRole('table');
    expect(within(restoredTable).getByText('Admin Utama')).toBeInTheDocument();
  });

  it('filters soft-deleted users, hides detail/delete on deleted rows, and restores with ConfirmDialog', async () => {
    const deletedUser = {
      ...secondUser,
      deleted_at: '2026-12-09T10:00:00.000Z'
    };
    let isDeleted = true;
    let failRestore = true;

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return jsonResponse(200, { data: createSession() });
      }
      if (url === '/api/v1/users/summary') {
        return jsonResponse(200, {
          data: [
            { role: 'admin', total: 1 },
            { role: 'user', total: isDeleted ? 0 : 1 }
          ]
        });
      }
      if (url === '/api/v1/users/2/restore' && init?.method === 'POST') {
        if (failRestore) {
          return jsonResponse(409, { message: 'Gagal memulihkan dari server' });
        }
        isDeleted = false;
        return jsonResponse(200, { data: { ...deletedUser, deleted_at: null } });
      }
      if (url.startsWith('/api/v1/users')) {
        const parsed = new URL(url, 'http://localhost');
        const statusParam = parsed.searchParams.get('status') ?? 'active';
        if (statusParam === 'deleted') {
          const rows = isDeleted ? [deletedUser] : [];
          return jsonResponse(200, {
            data: rows,
            meta: {
              totalData: rows.length,
              totalPage: rows.length > 0 ? 1 : 0,
              currentPage: 1,
              perPage: 10
            }
          });
        }
        if (statusParam === 'all') {
          return jsonResponse(200, {
            data: [adminActor, isDeleted ? deletedUser : secondUser],
            meta: { totalData: 2, totalPage: 1, currentPage: 1, perPage: 10 }
          });
        }
        const activeRows = isDeleted ? [adminActor] : [adminActor, secondUser];
        return jsonResponse(200, {
          data: activeRows,
          meta: { totalData: activeRows.length, totalPage: 1, currentPage: 1, perPage: 10 }
        });
      }
      return jsonResponse(404, { message: 'Not Found' });
    });

    const user = userEvent.setup();
    renderDashboard();

    await screen.findByRole('table');
    expect(screen.queryByText('Siti Rahma')).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Status'), 'deleted');
    const deletedTable = await screen.findByRole('table');
    expect(await within(deletedTable).findByText('Siti Rahma')).toBeInTheDocument();
    expect(within(deletedTable).getByText('Terhapus')).toBeInTheDocument();
    expect(within(deletedTable).queryByRole('link', { name: /Detail/i })).not.toBeInTheDocument();
    expect(
      within(deletedTable).queryByRole('button', { name: 'Hapus Siti Rahma' })
    ).not.toBeInTheDocument();

    const restoreBtn = within(deletedTable).getByRole('button', { name: 'Pulihkan Siti Rahma' });
    await user.click(restoreBtn);

    const cancelConfirm = await screen.findByRole('dialog', {
      name: 'Konfirmasi Pulihkan Pengguna'
    });
    await user.click(within(cancelConfirm).getByRole('button', { name: 'Batal' }));
    expect(fetchMock.mock.calls.some(([u]) => String(u) === '/api/v1/users/2/restore')).toBe(false);

    await user.click(within(deletedTable).getByRole('button', { name: 'Pulihkan Siti Rahma' }));
    const confirmFailDialog = await screen.findByRole('dialog', {
      name: 'Konfirmasi Pulihkan Pengguna'
    });
    await user.click(within(confirmFailDialog).getByRole('button', { name: 'Ya, Pulihkan' }));
    expect(await screen.findByText('Gagal memulihkan dari server')).toBeInTheDocument();

    failRestore = false;
    await user.click(within(deletedTable).getByRole('button', { name: 'Pulihkan Siti Rahma' }));
    const confirmPassDialog = await screen.findByRole('dialog', {
      name: 'Konfirmasi Pulihkan Pengguna'
    });
    await user.click(within(confirmPassDialog).getByRole('button', { name: 'Ya, Pulihkan' }));

    expect(await screen.findByText('Pengguna dipulihkan')).toBeInTheDocument();
    expect(await screen.findByText('Tidak ada pengguna yang cocok')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Status'), 'all');
    const allTable = await screen.findByRole('table');
    expect(await within(allTable).findByText('Siti Rahma')).toBeInTheDocument();
  });
});
