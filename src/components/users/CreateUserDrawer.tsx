import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useToast } from '../../contexts/ToastContext';
import { useCreateUser } from '../../hooks/useUsersQueries';
import { createUserSchema, type CreateUserFormValues } from '../../schemas/user.schema';
import { ApiError } from '../../types/api';
import { applyApiValidationErrors, getApiErrorMessage } from '../../utils/error-mapper';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  InputField,
  PasswordField,
  SelectField,
  SlideOverDrawer,
  type SelectOption
} from '../ui';
import { PasswordPolicyChecklist } from './PasswordPolicyChecklist';

export interface CreateUserDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PendingCreateContext {
  values: CreateUserFormValues;
  setError: ReturnType<typeof useForm<CreateUserFormValues>>['setError'];
  setServerError: (message: string | null) => void;
}

const ROLE_OPTIONS: readonly SelectOption[] = [
  { value: 'user', label: 'User' },
  { value: 'admin', label: 'Admin' }
];

const CREATE_FIELDS = ['name', 'username', 'password', 'confirm_password', 'role'] as const;

function CreateIdentityFields({
  register,
  errors
}: {
  register: ReturnType<typeof useForm<CreateUserFormValues>>['register'];
  errors: ReturnType<typeof useForm<CreateUserFormValues>>['formState']['errors'];
}) {
  return (
    <>
      <InputField
        label="Nama lengkap"
        placeholder="Masukkan nama lengkap"
        required
        error={errors.name?.message}
        {...register('name')}
      />
      <InputField
        label="Username"
        placeholder="Masukkan username"
        autoComplete="off"
        required
        error={errors.username?.message}
        {...register('username')}
      />
      <SelectField
        label="Peran"
        options={ROLE_OPTIONS}
        required
        error={errors.role?.message}
        {...register('role')}
      />
    </>
  );
}

function CreatePasswordFields({
  register,
  errors,
  passwordValue
}: {
  register: ReturnType<typeof useForm<CreateUserFormValues>>['register'];
  errors: ReturnType<typeof useForm<CreateUserFormValues>>['formState']['errors'];
  passwordValue: string;
}) {
  return (
    <>
      <PasswordField
        label="Kata sandi"
        autoComplete="new-password"
        placeholder="Kombinasi huruf besar, kecil, angka, dan simbol"
        required
        error={errors.password?.message}
        {...register('password')}
      />
      <PasswordPolicyChecklist password={passwordValue} />
      <PasswordField
        label="Konfirmasi kata sandi"
        autoComplete="new-password"
        placeholder="Ulangi kata sandi"
        required
        error={errors.confirm_password?.message}
        {...register('confirm_password')}
      />
    </>
  );
}

function CreateUserForm({
  isPending,
  onClose,
  onRequestConfirm
}: {
  isPending: boolean;
  onClose: () => void;
  onRequestConfirm: (
    values: CreateUserFormValues,
    setError: ReturnType<typeof useForm<CreateUserFormValues>>['setError'],
    setServerError: (message: string | null) => void
  ) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    watch,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: '',
      username: '',
      password: '',
      confirm_password: '',
      role: 'user'
    }
  });

  const passwordValue = watch('password');
  const bannerMessage = serverError ?? errors.root?.message ?? null;

  return (
    <form
      onSubmit={handleSubmit((values) => onRequestConfirm(values, setError, setServerError))}
      noValidate
      className="space-y-4"
    >
      {bannerMessage ? <AlertBanner variant="danger" description={bannerMessage} /> : null}
      <CreateIdentityFields register={register} errors={errors} />
      <CreatePasswordFields register={register} errors={errors} passwordValue={passwordValue} />
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Batal
        </Button>
        <Button type="submit" isLoading={isPending}>
          Simpan Pengguna
        </Button>
      </div>
    </form>
  );
}

export function CreateUserDrawer({ isOpen, onClose }: CreateUserDrawerProps) {
  const createMutation = useCreateUser();
  const toast = useToast();
  const [pendingCreate, setPendingCreate] = useState<PendingCreateContext | null>(null);

  const handleClose = () => {
    if (!createMutation.isPending) {
      setPendingCreate(null);
      onClose();
    }
  };

  const handleRequestConfirm = (
    values: CreateUserFormValues,
    setError: ReturnType<typeof useForm<CreateUserFormValues>>['setError'],
    setServerError: (message: string | null) => void
  ) => {
    setServerError(null);
    setPendingCreate({ values, setError, setServerError });
  };

  const handleConfirmCreate = async () => {
    if (!pendingCreate) {
      return;
    }
    const { values, setError, setServerError } = pendingCreate;
    try {
      const response = await createMutation.mutateAsync(values);
      toast.success('Pengguna ditambahkan', `Akun ${response.data.name} berhasil dibuat.`);
      setPendingCreate(null);
      onClose();
    } catch (error) {
      setPendingCreate(null);
      if (error instanceof ApiError && error.status === 409) {
        setError('username', { type: 'server', message: getApiErrorMessage(error) });
        return;
      }
      const mapped = applyApiValidationErrors(error, setError, CREATE_FIELDS);
      if (!mapped) {
        setServerError(getApiErrorMessage(error));
      }
    }
  };

  return (
    <>
      <SlideOverDrawer
        isOpen={isOpen}
        onClose={handleClose}
        title="Tambah Pengguna"
        description="Isi data akun untuk menambahkan pengguna baru."
        size="md"
      >
        {isOpen ? (
          <CreateUserForm
            isPending={createMutation.isPending}
            onClose={handleClose}
            onRequestConfirm={handleRequestConfirm}
          />
        ) : null}
      </SlideOverDrawer>
      <ConfirmDialog
        isOpen={Boolean(pendingCreate)}
        onClose={() => setPendingCreate(null)}
        onConfirm={handleConfirmCreate}
        title="Konfirmasi Tambah Pengguna"
        description="Pastikan data akun baru berikut sudah sesuai sebelum disimpan."
        details={
          pendingCreate
            ? [
                { label: 'Nama lengkap', value: pendingCreate.values.name },
                { label: 'Username', value: `@${pendingCreate.values.username}` },
                { label: 'Peran', value: pendingCreate.values.role === 'admin' ? 'Admin' : 'User' }
              ]
            : undefined
        }
        confirmLabel="Ya, Tambahkan"
        isLoading={createMutation.isPending}
      />
    </>
  );
}
