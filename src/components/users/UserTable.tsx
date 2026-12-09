import { ArrowDown, ArrowUp, ArrowUpDown, Eye, RotateCcw, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { canDeleteUser, canReadUser, canRestoreUser } from '../../config/permissions';
import type { PublicUser } from '../../types/auth';
import type { SortDirection, UserSortField } from '../../types/user';
import { formatDateTime } from '../../utils/date';
import { Badge, Button, EmptyState, Skeleton } from '../ui';

export interface UserTableProps {
  users: readonly PublicUser[];
  actor: PublicUser;
  sortBy: UserSortField;
  sortDir: SortDirection;
  isLoading: boolean;
  isFetching: boolean;
  hasActiveFilters: boolean;
  onSortChange: (field: UserSortField) => void;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
  onResetFilters: () => void;
}

interface SortColumnDef {
  field: UserSortField;
  label: string;
}

const SORT_COLUMNS: readonly SortColumnDef[] = [
  { field: 'id', label: 'ID' },
  { field: 'username', label: 'Username' },
  { field: 'name', label: 'Nama' },
  { field: 'role', label: 'Peran' },
  { field: 'created_at', label: 'Dibuat' },
  { field: 'updated_at', label: 'Diubah' }
];

function SortIcon({ active, dir }: { active: boolean; dir: SortDirection }) {
  if (!active) {
    return <ArrowUpDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
  }
  return dir === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 text-accent-hover" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-accent-hover" aria-hidden="true" />
  );
}

function TableHeadRow({
  sortBy,
  sortDir,
  showActionsColumn,
  onSortChange
}: {
  sortBy: UserSortField;
  sortDir: SortDirection;
  showActionsColumn: boolean;
  onSortChange: (field: UserSortField) => void;
}) {
  return (
    <thead className="border-b border-border bg-surface-muted/70 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
      <tr>
        {SORT_COLUMNS.map((column) => {
          const isActive = sortBy === column.field;
          const ariaSort = isActive ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
          return (
            <th key={column.field} scope="col" aria-sort={ariaSort} className="px-4 py-2.5">
              <button
                type="button"
                onClick={() => onSortChange(column.field)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-sm text-left text-xs font-semibold uppercase tracking-wide text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span>{column.label}</span>
                <SortIcon active={isActive} dir={sortDir} />
              </button>
            </th>
          );
        })}
        <th scope="col" className="px-4 py-2.5">
          Status
        </th>
        {showActionsColumn ? (
          <th scope="col" className="px-4 py-2.5 text-right">
            Aksi
          </th>
        ) : null}
      </tr>
    </thead>
  );
}

function RowActions({
  row,
  actor,
  onDeleteClick,
  onRestoreClick
}: {
  row: PublicUser;
  actor: PublicUser;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
}) {
  const showDetail = row.deleted_at === null && canReadUser(actor, row.id);
  const showDelete = canDeleteUser(actor, row.id, row.deleted_at);
  const showRestore = canRestoreUser(actor, row);

  if (!showDetail && !showDelete && !showRestore) {
    return null;
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {showDetail ? (
        <Link
          to={`/users/${row.id}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-9"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Detail</span>
        </Link>
      ) : null}
      {showDelete ? (
        <Button
          variant="danger"
          size="sm"
          aria-label={`Hapus ${row.name}`}
          onClick={() => onDeleteClick(row)}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hapus</span>
        </Button>
      ) : null}
      {showRestore ? (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Pulihkan ${row.name}`}
          onClick={() => onRestoreClick(row)}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pulihkan</span>
        </Button>
      ) : null}
    </div>
  );
}

function AccountStatusCell({ deletedAt }: { deletedAt: string | null }) {
  if (deletedAt === null) {
    return <Badge variant="success">Aktif</Badge>;
  }
  return (
    <div className="space-y-0.5">
      <Badge variant="danger">Terhapus</Badge>
      <p className="font-mono text-[11px] text-ink-muted tabular-nums">
        {formatDateTime(deletedAt)}
      </p>
    </div>
  );
}

function UserDesktopRow({
  row,
  actor,
  showActionsColumn,
  onDeleteClick,
  onRestoreClick
}: {
  row: PublicUser;
  actor: PublicUser;
  showActionsColumn: boolean;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
}) {
  return (
    <tr className="hover:bg-surface-muted/40">
      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">
        #{row.id}
      </td>
      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink">{row.username}</td>
      <td className="px-4 py-3 text-sm font-medium text-ink">{row.name}</td>
      <td className="whitespace-nowrap px-4 py-3">
        <Badge variant={row.role} />
      </td>
      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">
        {formatDateTime(row.created_at)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">
        {formatDateTime(row.updated_at)}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <AccountStatusCell deletedAt={row.deleted_at} />
      </td>
      {showActionsColumn ? (
        <td className="whitespace-nowrap px-4 py-3 text-right">
          <RowActions
            row={row}
            actor={actor}
            onDeleteClick={onDeleteClick}
            onRestoreClick={onRestoreClick}
          />
        </td>
      ) : null}
    </tr>
  );
}

function UserMobileCardItem({
  row,
  actor,
  onDeleteClick,
  onRestoreClick
}: {
  row: PublicUser;
  actor: PublicUser;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
}) {
  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{row.name}</p>
          <p className="truncate font-mono text-xs text-ink-muted">
            #{row.id} @{row.username}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge variant={row.role} />
          <Badge variant={row.deleted_at === null ? 'success' : 'danger'}>
            {row.deleted_at === null ? 'Aktif' : 'Terhapus'}
          </Badge>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="font-mono tabular-nums">Dibuat: {formatDateTime(row.created_at)}</span>
        <span className="font-mono tabular-nums">Diubah: {formatDateTime(row.updated_at)}</span>
        {row.deleted_at ? (
          <span className="font-mono tabular-nums">Dihapus: {formatDateTime(row.deleted_at)}</span>
        ) : null}
      </div>
      <RowActions
        row={row}
        actor={actor}
        onDeleteClick={onDeleteClick}
        onRestoreClick={onRestoreClick}
      />
    </li>
  );
}

function TableSkeletonView() {
  return (
    <div role="status" aria-label="Memuat daftar pengguna" className="p-4">
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((index) => (
          <Skeleton key={index} variant="rect" height="2.75rem" />
        ))}
      </div>
    </div>
  );
}

function DesktopUsersTable(props: {
  users: readonly PublicUser[];
  actor: PublicUser;
  sortBy: UserSortField;
  sortDir: SortDirection;
  showActionsColumn: boolean;
  onSortChange: (field: UserSortField) => void;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
}) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-border text-sm">
        <TableHeadRow
          sortBy={props.sortBy}
          sortDir={props.sortDir}
          showActionsColumn={props.showActionsColumn}
          onSortChange={props.onSortChange}
        />
        <tbody className="divide-y divide-border bg-surface">
          {props.users.map((row) => (
            <UserDesktopRow
              key={row.id}
              row={row}
              actor={props.actor}
              showActionsColumn={props.showActionsColumn}
              onDeleteClick={props.onDeleteClick}
              onRestoreClick={props.onRestoreClick}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MobileUsersList(props: {
  users: readonly PublicUser[];
  actor: PublicUser;
  onDeleteClick: (user: PublicUser) => void;
  onRestoreClick: (user: PublicUser) => void;
}) {
  return (
    <ul className="divide-y divide-border md:hidden">
      {props.users.map((row) => (
        <UserMobileCardItem
          key={row.id}
          row={row}
          actor={props.actor}
          onDeleteClick={props.onDeleteClick}
          onRestoreClick={props.onRestoreClick}
        />
      ))}
    </ul>
  );
}

function hasAnyRowAction(users: readonly PublicUser[], actor: PublicUser): boolean {
  return users.some(
    (row) =>
      (row.deleted_at === null && canReadUser(actor, row.id)) ||
      canDeleteUser(actor, row.id, row.deleted_at) ||
      canRestoreUser(actor, row)
  );
}

export function UserTable(props: UserTableProps) {
  if (props.isLoading) {
    return <TableSkeletonView />;
  }

  if (props.users.length === 0) {
    if (props.hasActiveFilters) {
      return (
        <EmptyState
          icon={Search}
          title="Tidak ada pengguna yang cocok"
          description="Sesuaikan kata kunci, status, atau rentang tanggal untuk menampilkan hasil."
          action={
            <Button variant="secondary" size="sm" onClick={props.onResetFilters}>
              Reset Filter
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        title="Belum ada pengguna aktif"
        description="Tambahkan pengguna baru untuk mulai mengelola akses akun."
      />
    );
  }

  const showActionsColumn = hasAnyRowAction(props.users, props.actor);

  return (
    <div className={props.isFetching ? 'opacity-70 transition-opacity duration-150' : ''}>
      <DesktopUsersTable
        users={props.users}
        actor={props.actor}
        sortBy={props.sortBy}
        sortDir={props.sortDir}
        showActionsColumn={showActionsColumn}
        onSortChange={props.onSortChange}
        onDeleteClick={props.onDeleteClick}
        onRestoreClick={props.onRestoreClick}
      />
      <MobileUsersList
        users={props.users}
        actor={props.actor}
        onDeleteClick={props.onDeleteClick}
        onRestoreClick={props.onRestoreClick}
      />
    </div>
  );
}
