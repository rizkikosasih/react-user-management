import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useToast } from '../../contexts/ToastContext';
import { useDeleteUser } from '../../hooks/useUsersQueries';
import { deleteUserSchema, type DeleteUserFormValues } from '../../schemas/user.schema';
import type { PublicUser } from '../../types/auth';
import { applyApiValidationErrors, getApiErrorMessage } from '../../utils/error-mapper';
import { AlertBanner, Badge, Button, ModalDialog, PasswordField } from '../ui';

export interface DeleteUserModalProps {
  targetUser: PublicUser | null;
  onClose: () => void;
  onDeleted?: () => void;
}

const DELETE_FIELDS = ['confirm_password'] as const;

function DeleteTargetPreview({ targetUser }: { targetUser: PublicUser }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface-muted/70 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">{targetUser.name}</p>
        <p className="truncate font-mono text-xs text-ink-muted">@{targetUser.username}</p>
      </div>
      <Badge variant={targetUser.role} />
    </div>
  );
}

function DeleteUserForm({
  targetUser,
  isPending,
  onClose,
  onConfirmDelete
}: {
  targetUser: PublicUser;
  isPending: boolean;
  onClose: () => void;
  onConfirmDelete: (
    values: DeleteUserFormValues,
    setError: ReturnType<typeof useForm<DeleteUserFormValues>>['setError'],
    setServerError: (message: string | null) => void
  ) => Promise<void>;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<DeleteUserFormValues>({
    resolver: zodResolver(deleteUserSchema),
    defaultValues: { confirm_password: '' }
  });

  const bannerMessage = serverError ?? errors.root?.message ?? null;

  return (
    <form
      onSubmit={handleSubmit((values) => onConfirmDelete(values, setError, setServerError))}
      noValidate
      className="space-y-4"
    >
      <DeleteTargetPreview targetUser={targetUser} />
      {bannerMessage ? <AlertBanner variant="danger" description={bannerMessage} /> : null}
      <PasswordField
        label="Konfirmasi kata sandi admin"
        autoComplete="current-password"
        placeholder="Masukkan kata sandi admin"
        required
        error={errors.confirm_password?.message}
        {...register('confirm_password')}
      />
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Batal
        </Button>
        <Button type="submit" variant="danger" isLoading={isPending}>
          Hapus Pengguna
        </Button>
      </div>
    </form>
  );
}

export function DeleteUserModal({ targetUser, onClose, onDeleted }: DeleteUserModalProps) {
  const deleteMutation = useDeleteUser();
  const toast = useToast();

  const handleClose = () => {
    if (!deleteMutation.isPending) {
      onClose();
    }
  };

  const handleConfirmDelete = async (
    values: DeleteUserFormValues,
    setError: ReturnType<typeof useForm<DeleteUserFormValues>>['setError'],
    setServerError: (message: string | null) => void
  ) => {
    if (!targetUser) {
      return;
    }
    setServerError(null);
    try {
      await deleteMutation.mutateAsync({ id: targetUser.id, payload: values });
      toast.success('Pengguna dihapus', `Akun ${targetUser.name} berhasil dinonaktifkan.`);
      onClose();
      onDeleted?.();
    } catch (error) {
      const mapped = applyApiValidationErrors(error, setError, DELETE_FIELDS);
      if (!mapped) {
        setServerError(getApiErrorMessage(error));
      }
    }
  };

  return (
    <ModalDialog
      isOpen={Boolean(targetUser)}
      onClose={handleClose}
      title="Hapus Pengguna"
      description="Masukkan kata sandi admin Anda untuk menghapus lunak akun ini. Akun dinonaktifkan dengan pencatatan audit dan dapat dipulihkan kembali."
      size="sm"
    >
      {targetUser ? (
        <DeleteUserForm
          key={targetUser.id}
          targetUser={targetUser}
          isPending={deleteMutation.isPending}
          onClose={handleClose}
          onConfirmDelete={handleConfirmDelete}
        />
      ) : null}
    </ModalDialog>
  );
}
