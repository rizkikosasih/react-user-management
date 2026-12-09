import { ArrowLeft, Trash2, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner, Badge, Button, Card, EmptyState, Skeleton } from '../components/ui';
import { DeleteUserModal } from '../components/users/DeleteUserModal';
import { PasswordChangeForm } from '../components/users/PasswordChangeForm';
import { ProfileEditForm } from '../components/users/ProfileEditForm';
import {
  canChangeUserPassword,
  canDeleteUser,
  canEditUser,
  canReadUser,
  hasPermission
} from '../config/permissions';
import { useAuth } from '../contexts/AuthContext';
import { useUserDetail } from '../hooks/useUsersQueries';
import { ApiError } from '../types/api';
import type { PublicUser } from '../types/auth';
import { formatDateTime } from '../utils/date';
import { getApiErrorMessage } from '../utils/error-mapper';

export interface UserDetailPageProps {
  mode?: 'detail' | 'profile';
}

function parsePositiveId(rawId: string | undefined): number | null {
  if (!rawId || !/^\d+$/.test(rawId)) {
    return null;
  }
  const parsed = Number(rawId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function BackToUsersLink() {
  return (
    <Link
      to="/users"
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-9"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span>Kembali ke Daftar Pengguna</span>
    </Link>
  );
}

function UserDetailSkeleton() {
  return (
    <div role="status" aria-label="Memuat detail pengguna" className="space-y-6">
      <Skeleton variant="rect" width="12rem" height="2rem" />
      <Skeleton variant="rect" height="6rem" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton variant="rect" height="18rem" />
        <Skeleton variant="rect" height="18rem" />
      </div>
    </div>
  );
}

function UserMissingState({ canList }: { canList: boolean }) {
  return (
    <Card>
      <EmptyState
        icon={UserX}
        title="Pengguna tidak ditemukan"
        description="Data pengguna tidak tersedia atau sudah tidak aktif."
        action={canList ? <BackToUsersLink /> : undefined}
      />
    </Card>
  );
}

function UserSummaryBanner({
  targetUser,
  canDelete,
  onDeleteRequest
}: {
  targetUser: PublicUser;
  canDelete: boolean;
  onDeleteRequest: () => void;
}) {
  return (
    <Card padding="md">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-semibold text-ink">{targetUser.name}</h2>
            <Badge variant={targetUser.role} />
          </div>
          <p className="font-mono text-xs text-ink-muted">
            ID #{targetUser.id} | @{targetUser.username}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-ink-muted">
            <span className="font-mono tabular-nums">
              Dibuat: {formatDateTime(targetUser.created_at)}
            </span>
            <span className="font-mono tabular-nums">
              Diubah: {formatDateTime(targetUser.updated_at)}
            </span>
          </div>
        </div>
        {canDelete ? (
          <Button variant="danger" size="sm" onClick={onDeleteRequest}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Hapus Pengguna</span>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function UserDetailFormsGrid({
  targetUser,
  actor,
  showEditForm,
  showPasswordForm
}: {
  targetUser: PublicUser;
  actor: PublicUser;
  showEditForm: boolean;
  showPasswordForm: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {showEditForm ? (
        <ProfileEditForm key={`profile-${targetUser.id}`} targetUser={targetUser} actor={actor} />
      ) : null}
      {showPasswordForm ? (
        <PasswordChangeForm key={`password-${targetUser.id}`} targetUserId={targetUser.id} />
      ) : null}
    </div>
  );
}

export function UserDetailPage({ mode = 'detail' }: UserDetailPageProps) {
  const { user: actor } = useAuth();
  const { id } = useParams<'id'>();
  const navigate = useNavigate();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const isProfileMode = mode === 'profile';
  const parsedParamId = isProfileMode ? (actor?.id ?? null) : parsePositiveId(id);
  const canList = Boolean(actor && hasPermission(actor.role, 'users:list'));
  const canReadAny = Boolean(actor && hasPermission(actor.role, 'users:read:any'));

  const isAuthorizedTarget = Boolean(
    actor && parsedParamId !== null && canReadUser(actor, parsedParamId)
  );
  const detailQuery = useUserDetail(isAuthorizedTarget ? parsedParamId : null, {
    enabled: isAuthorizedTarget
  });

  if (!actor) {
    return null;
  }

  if (!isProfileMode && (parsedParamId === null || !canReadUser(actor, parsedParamId))) {
    return canReadAny ? <UserMissingState canList={canList} /> : <Navigate to="/profile" replace />;
  }

  if (detailQuery.isLoading) {
    return <UserDetailSkeleton />;
  }

  if (detailQuery.isError) {
    if (detailQuery.error instanceof ApiError && detailQuery.error.status === 404) {
      return canReadAny ? (
        <UserMissingState canList={canList} />
      ) : (
        <Navigate to="/profile" replace />
      );
    }
    return (
      <div className="space-y-4">
        {canList ? <BackToUsersLink /> : null}
        <AlertBanner variant="danger" title="Detail pengguna gagal dimuat">
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span>{getApiErrorMessage(detailQuery.error)}</span>
            <Button variant="secondary" size="sm" onClick={() => void detailQuery.refetch()}>
              Coba Lagi
            </Button>
          </div>
        </AlertBanner>
      </div>
    );
  }

  const targetUser = detailQuery.data?.data;
  if (!targetUser) {
    return null;
  }

  const pageTitle = isProfileMode || targetUser.id === actor.id ? 'Profil Saya' : 'Detail Pengguna';
  const showDelete = canDeleteUser(actor, targetUser.id, targetUser.deleted_at);
  const showEditForm = canEditUser(actor, targetUser.id);
  const showPasswordForm = canChangeUserPassword(actor, targetUser.id);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {canList ? <BackToUsersLink /> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{pageTitle}</h1>
      </div>
      <UserSummaryBanner
        targetUser={targetUser}
        canDelete={showDelete}
        onDeleteRequest={() => setIsDeleteOpen(true)}
      />
      <UserDetailFormsGrid
        targetUser={targetUser}
        actor={actor}
        showEditForm={showEditForm}
        showPasswordForm={showPasswordForm}
      />
      {showDelete ? (
        <DeleteUserModal
          targetUser={isDeleteOpen ? targetUser : null}
          onClose={() => setIsDeleteOpen(false)}
          onDeleted={() => navigate('/users', { replace: true })}
        />
      ) : null}
    </div>
  );
}
