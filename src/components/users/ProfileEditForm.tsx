import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { canEditUser, canEditUserRole } from '../../config/permissions';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { usePatchUserProfile, useReplaceUserProfile } from '../../hooks/useUsersQueries';
import { replaceUserSchema } from '../../schemas/user.schema';
import { ApiError } from '../../types/api';
import type { PublicUser, Role } from '../../types/auth';
import type { PatchUserPayload } from '../../types/user';
import { applyApiValidationErrors, getApiErrorMessage } from '../../utils/error-mapper';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  InputField,
  SelectField,
  type ConfirmDetailItem,
  type SelectOption
} from '../ui';

export interface ProfileEditFormProps {
  targetUser: PublicUser;
  actor: PublicUser;
}

interface ProfileFormValues {
  name: string;
  username: string;
  role?: Role;
}

interface PendingProfileSubmit {
  values: ProfileFormValues;
  payload: PatchUserPayload;
  changedCount: number;
  details: ConfirmDetailItem[];
}

const ROLE_OPTIONS: readonly SelectOption[] = [
  { value: 'user', label: 'User' },
  { value: 'admin', label: 'Admin' }
];

const selfProfileSchema = replaceUserSchema.omit({ role: true });

function buildChangedPatch(
  values: ProfileFormValues,
  targetUser: PublicUser,
  canChangeRole: boolean
): { payload: PatchUserPayload; changedCount: number; details: ConfirmDetailItem[] } {
  const nextName = values.name.trim();
  const nextUsername = values.username.trim();
  const payload: PatchUserPayload = {};
  const details: ConfirmDetailItem[] = [];

  if (nextName !== targetUser.name) {
    payload.name = nextName;
    details.push({ label: 'Nama lengkap', value: nextName });
  }
  if (nextUsername !== targetUser.username) {
    payload.username = nextUsername;
    details.push({ label: 'Username', value: `@${nextUsername}` });
  }
  if (canChangeRole && values.role && values.role !== targetUser.role) {
    payload.role = values.role;
    details.push({
      label: 'Peran akses',
      value: values.role === 'admin' ? 'Admin' : 'User'
    });
  }

  return { payload, changedCount: details.length, details };
}

function ProfileFormFields({
  register,
  errors,
  canChangeRole,
  disabled
}: {
  register: ReturnType<typeof useForm<ProfileFormValues>>['register'];
  errors: ReturnType<typeof useForm<ProfileFormValues>>['formState']['errors'];
  canChangeRole: boolean;
  disabled: boolean;
}) {
  return (
    <>
      <InputField
        label="Nama lengkap"
        disabled={disabled}
        required
        error={errors.name?.message}
        {...register('name')}
      />
      <InputField
        label="Username"
        disabled={disabled}
        required
        error={errors.username?.message}
        {...register('username')}
      />
      {canChangeRole ? (
        <SelectField
          label="Peran"
          options={ROLE_OPTIONS}
          disabled={disabled}
          required
          error={errors.role?.message}
          {...register('role')}
        />
      ) : null}
    </>
  );
}

export function ProfileEditForm({ targetUser, actor }: ProfileEditFormProps) {
  const { syncCurrentUser } = useAuth();
  const toast = useToast();
  const patchMutation = usePatchUserProfile();
  const replaceMutation = useReplaceUserProfile();
  const [serverError, setServerError] = useState<string | null>(null);
  const [noChangeNotice, setNoChangeNotice] = useState<string | null>(null);
  const [pendingSubmit, setPendingSubmit] = useState<PendingProfileSubmit | null>(null);

  const canEdit = canEditUser(actor, targetUser.id);
  const canChangeRole = canEditUserRole(actor);
  const isSaving = patchMutation.isPending || replaceMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors }
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(canChangeRole ? replaceUserSchema : selfProfileSchema),
    defaultValues: {
      name: targetUser.name,
      username: targetUser.username,
      ...(canChangeRole ? { role: targetUser.role } : {})
    }
  });

  if (!canEdit) {
    return null;
  }

  const onRequestConfirm = (values: ProfileFormValues) => {
    setServerError(null);
    setNoChangeNotice(null);

    const { payload, changedCount, details } = buildChangedPatch(values, targetUser, canChangeRole);
    if (changedCount === 0) {
      setNoChangeNotice('Tidak ada perubahan data untuk disimpan.');
      return;
    }

    setPendingSubmit({ values, payload, changedCount, details });
  };

  const handleConfirmSave = async () => {
    if (!pendingSubmit) {
      return;
    }
    const { values, payload, changedCount } = pendingSubmit;

    try {
      const response =
        canChangeRole && changedCount === 3
          ? await replaceMutation.mutateAsync({
              id: targetUser.id,
              payload: {
                name: values.name.trim(),
                username: values.username.trim(),
                role: values.role ?? targetUser.role
              }
            })
          : await patchMutation.mutateAsync({ id: targetUser.id, payload });

      if (response.data.id === actor.id) {
        syncCurrentUser(response.data);
      }
      reset({
        name: response.data.name,
        username: response.data.username,
        ...(canChangeRole ? { role: response.data.role } : {})
      });
      setPendingSubmit(null);
      toast.success('Profil disimpan', 'Perubahan profil pengguna berhasil disimpan.');
    } catch (error) {
      setPendingSubmit(null);
      if (error instanceof ApiError && error.status === 409) {
        setError('username', { type: 'server', message: getApiErrorMessage(error) });
        return;
      }
      const allowedFields = canChangeRole
        ? (['name', 'username', 'role'] as const)
        : (['name', 'username'] as const);
      const mapped = applyApiValidationErrors(error, setError, allowedFields);
      if (!mapped) {
        setServerError(getApiErrorMessage(error));
      }
    }
  };

  const bannerError = serverError ?? errors.root?.message ?? null;

  return (
    <>
      <Card title="Informasi Profil" description="Kelola nama, username, dan detail akun aktif.">
        <form onSubmit={handleSubmit(onRequestConfirm)} noValidate className="space-y-4">
          {bannerError ? <AlertBanner variant="danger" description={bannerError} /> : null}
          {noChangeNotice ? <AlertBanner variant="info" description={noChangeNotice} /> : null}
          <ProfileFormFields
            register={register}
            errors={errors}
            canChangeRole={canChangeRole}
            disabled={isSaving}
          />
          <div className="pt-2">
            <Button type="submit" isLoading={isSaving}>
              Simpan Profil
            </Button>
          </div>
        </form>
      </Card>
      <ConfirmDialog
        isOpen={Boolean(pendingSubmit)}
        onClose={() => setPendingSubmit(null)}
        onConfirm={handleConfirmSave}
        title="Konfirmasi Perubahan Profil"
        description={`Simpan perubahan data profil untuk akun @${targetUser.username}?`}
        details={pendingSubmit?.details}
        confirmLabel="Ya, Simpan Perubahan"
        isLoading={isSaving}
      />
    </>
  );
}
