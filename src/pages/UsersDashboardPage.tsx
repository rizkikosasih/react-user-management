import { useCallback, useState } from 'react';
import { AlertBanner, Button, Card, ConfirmDialog } from '../components/ui';
import { CreateUserDrawer } from '../components/users/CreateUserDrawer';
import { DeleteUserModal } from '../components/users/DeleteUserModal';
import { PaginationBar } from '../components/users/PaginationBar';
import { UserFilterBar } from '../components/users/UserFilterBar';
import { UserSummaryCards } from '../components/users/UserSummaryCards';
import { UserTable } from '../components/users/UserTable';
import { hasPermission } from '../config/permissions';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useExportUsersCsv, useRestoreUser, useUsersList } from '../hooks/useUsersQueries';
import { validateDateRangeFilter } from '../schemas/user.schema';
import type { PublicUser, Role } from '../types/auth';
import type { SortDirection, UserSortField, UserStatusFilter } from '../types/user';
import { getApiErrorMessage } from '../utils/error-mapper';

function DashboardHeader() {
  return (
    <header>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Daftar Pengguna</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Kelola akun aktif, peran akses, akun terhapus, serta ekspor data pengguna.
      </p>
    </header>
  );
}

function DashboardTableCard({
  rows,
  meta,
  actor,
  sortBy,
  sortDir,
  isLoading,
  isFetching,
  hasActiveFilters,
  isDateRangeValid,
  onSortChange,
  onDeleteClick,
  onRestoreClick,
  onResetFilters,
  onPageChange,
  onLimitChange
}: {
  rows: PublicUser[];
  meta: { totalData: number; totalPage: number; currentPage: number; perPage: number };
  actor: PublicUser;
  sortBy: UserSortField;
  sortDir: SortDirection;
  isLoading: boolean;
  isFetching: boolean;
  hasActiveFilters: boolean;
  isDateRangeValid: boolean;
  onSortChange: (field: UserSortField) => void;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}) {
  return (
    <Card padding="none">
      <UserTable
        users={rows}
        actor={actor}
        sortBy={sortBy}
        sortDir={sortDir}
        isLoading={isLoading}
        isFetching={isFetching}
        hasActiveFilters={hasActiveFilters}
        onSortChange={onSortChange}
        onDeleteClick={onDeleteClick}
        onRestoreClick={onRestoreClick}
        onResetFilters={onResetFilters}
      />
      <PaginationBar
        currentPage={meta.currentPage}
        totalPage={meta.totalPage}
        totalData={meta.totalData}
        perPage={meta.perPage}
        isDisabled={isLoading || !isDateRangeValid}
        onPageChange={onPageChange}
        onLimitChange={onLimitChange}
      />
    </Card>
  );
}

export function UsersDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [status, setStatus] = useState<UserStatusFilter>('active');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [filterResetCount, setFilterResetCount] = useState(0);
  const [sortBy, setSortBy] = useState<UserSortField>('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PublicUser | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<PublicUser | null>(null);

  const isDateRangeValid = validateDateRangeFilter(createdFrom, createdTo);
  const usersQuery = useUsersList(
    { page, limit, q, role, status, createdFrom, createdTo, sortBy, sortDir },
    { enabled: Boolean(user) && isDateRangeValid }
  );
  const exportMutation = useExportUsersCsv();
  const restoreMutation = useRestoreUser();

  const canSummary = Boolean(user && hasPermission(user.role, 'users:summary'));
  const canCreate = Boolean(user && hasPermission(user.role, 'users:create'));
  const canExport = Boolean(user && hasPermission(user.role, 'users:export'));
  const canDelete = Boolean(user && hasPermission(user.role, 'users:delete:any'));
  const canRestore = Boolean(user && hasPermission(user.role, 'users:restore:any'));
  const hasActiveFilters = Boolean(q || role || status !== 'active' || createdFrom || createdTo);

  const handleSearchChange = useCallback((nextQ: string) => {
    setQ(nextQ);
    setPage(1);
  }, []);

  const handleRoleChange = (nextRole: Role | '') => {
    setRole(nextRole);
    setPage(1);
  };

  const handleStatusChange = (nextStatus: UserStatusFilter) => {
    setStatus(nextStatus);
    setPage(1);
  };

  const handleCreatedFromChange = (value: string) => {
    setCreatedFrom(value);
    setPage(1);
  };

  const handleCreatedToChange = (value: string) => {
    setCreatedTo(value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setQ('');
    setRole('');
    setStatus('active');
    setCreatedFrom('');
    setCreatedTo('');
    setPage(1);
    setFilterResetCount((prev) => prev + 1);
  };

  const handleSortChange = (field: UserSortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const handleExportCsv = async () => {
    if (!isDateRangeValid) {
      return;
    }
    try {
      await exportMutation.mutateAsync({
        q,
        role,
        status,
        createdFrom,
        createdTo,
        sortBy,
        sortDir
      });
      toast.success('Ekspor selesai', 'Berkas CSV pengguna berhasil diunduh.');
    } catch (error) {
      toast.error('Ekspor gagal', getApiErrorMessage(error));
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) {
      return;
    }
    try {
      await restoreMutation.mutateAsync(restoreTarget.id);
      toast.success('Pengguna dipulihkan', `Akun ${restoreTarget.name} telah diaktifkan kembali.`);
      setRestoreTarget(null);
    } catch (error) {
      setRestoreTarget(null);
      toast.error('Pemulihan gagal', getApiErrorMessage(error));
    }
  };

  if (!user) {
    return null;
  }

  const rows = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta ?? {
    totalData: 0,
    totalPage: 0,
    currentPage: page,
    perPage: limit
  };

  return (
    <div className="space-y-6">
      <DashboardHeader />
      {canSummary ? <UserSummaryCards /> : null}
      <UserFilterBar
        key={filterResetCount}
        activeSearch={q}
        role={role}
        status={status}
        createdFrom={createdFrom}
        createdTo={createdTo}
        isDateRangeValid={isDateRangeValid}
        canExport={canExport}
        canCreate={canCreate}
        isExporting={exportMutation.isPending}
        onSearchChange={handleSearchChange}
        onRoleChange={handleRoleChange}
        onStatusChange={handleStatusChange}
        onCreatedFromChange={handleCreatedFromChange}
        onCreatedToChange={handleCreatedToChange}
        onResetFilters={handleResetFilters}
        onExportCsv={() => void handleExportCsv()}
        onCreateClick={() => setIsCreateOpen(true)}
      />
      {usersQuery.isError ? (
        <AlertBanner variant="danger" title="Daftar pengguna gagal dimuat">
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span>{getApiErrorMessage(usersQuery.error)}</span>
            <Button variant="secondary" size="sm" onClick={() => void usersQuery.refetch()}>
              Coba Lagi
            </Button>
          </div>
        </AlertBanner>
      ) : null}
      <DashboardTableCard
        rows={rows}
        meta={meta}
        actor={user}
        sortBy={sortBy}
        sortDir={sortDir}
        isLoading={usersQuery.isLoading}
        isFetching={usersQuery.isFetching}
        hasActiveFilters={hasActiveFilters}
        isDateRangeValid={isDateRangeValid}
        onSortChange={handleSortChange}
        onDeleteClick={setDeleteTarget}
        onRestoreClick={setRestoreTarget}
        onResetFilters={handleResetFilters}
        onPageChange={setPage}
        onLimitChange={handleLimitChange}
      />
      {canCreate ? (
        <CreateUserDrawer isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      ) : null}
      {canDelete ? (
        <DeleteUserModal targetUser={deleteTarget} onClose={() => setDeleteTarget(null)} />
      ) : null}
      {canRestore ? (
        <ConfirmDialog
          isOpen={Boolean(restoreTarget)}
          onClose={() => setRestoreTarget(null)}
          onConfirm={handleConfirmRestore}
          title="Konfirmasi Pulihkan Pengguna"
          description="Akun yang dipulihkan akan kembali aktif dan dapat digunakan untuk masuk."
          details={
            restoreTarget
              ? [
                  { label: 'Nama lengkap', value: restoreTarget.name },
                  { label: 'Username', value: `@${restoreTarget.username}` },
                  { label: 'Peran', value: restoreTarget.role === 'admin' ? 'Admin' : 'User' }
                ]
              : undefined
          }
          confirmLabel="Ya, Pulihkan"
          isLoading={restoreMutation.isPending}
        />
      ) : null}
    </div>
  );
}
