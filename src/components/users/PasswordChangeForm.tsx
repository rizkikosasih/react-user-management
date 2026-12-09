import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useToast } from '../../contexts/ToastContext';
import { useChangeUserPassword } from '../../hooks/useUsersQueries';
import { changePasswordSchema, type ChangePasswordFormValues } from '../../schemas/user.schema';
import { applyApiValidationErrors, getApiErrorMessage } from '../../utils/error-mapper';
import { AlertBanner, Button, Card, ConfirmDialog, PasswordField } from '../ui';
import { PasswordPolicyChecklist } from './PasswordPolicyChecklist';

export interface PasswordChangeFormProps {
  targetUserId: number;
  disabled?: boolean;
}

const PASSWORD_FIELDS = ['password', 'confirm_password'] as const;

function PasswordFieldsGroup({
  register,
  errors,
  passwordValue,
  disabled
}: {
  register: ReturnType<typeof useForm<ChangePasswordFormValues>>['register'];
  errors: ReturnType<typeof useForm<ChangePasswordFormValues>>['formState']['errors'];
  passwordValue: string;
  disabled: boolean;
}) {
  return (
    <>
      <PasswordField
        label="Kata sandi baru"
        autoComplete="new-password"
        placeholder="Kombinasi huruf besar, kecil, angka, dan simbol"
        disabled={disabled}
        required
        error={errors.password?.message}
        {...register('password')}
      />
      <PasswordPolicyChecklist password={passwordValue} />
      <PasswordField
        label="Konfirmasi kata sandi baru"
        autoComplete="new-password"
        placeholder="Ulangi kata sandi baru"
        disabled={disabled}
        required
        error={errors.confirm_password?.message}
        {...register('confirm_password')}
      />
    </>
  );
}

export function PasswordChangeForm({ targetUserId, disabled = false }: PasswordChangeFormProps) {
  const passwordMutation = useChangeUserPassword();
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingValues, setPendingValues] = useState<ChangePasswordFormValues | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    reset,
    setError,
    formState: { errors }
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      password: '',
      confirm_password: ''
    }
  });

  const passwordValue = watch('password');

  const onRequestConfirm = (values: ChangePasswordFormValues) => {
    setServerError(null);
    setPendingValues(values);
  };

  const handleConfirmPasswordChange = async () => {
    if (!pendingValues) {
      return;
    }
    try {
      await passwordMutation.mutateAsync({ id: targetUserId, payload: pendingValues });
      reset({ password: '', confirm_password: '' });
      setPendingValues(null);
      toast.success('Kata sandi diubah', 'Kata sandi baru telah disimpan.');
    } catch (error) {
      setPendingValues(null);
      const mapped = applyApiValidationErrors(error, setError, PASSWORD_FIELDS);
      if (!mapped) {
        setServerError(getApiErrorMessage(error));
      }
    }
  };

  const bannerError = serverError ?? errors.root?.message ?? null;

  return (
    <>
      <Card
        title="Ubah Kata Sandi"
        description="Gunakan kata sandi kuat dengan huruf besar, huruf kecil, angka, dan simbol."
      >
        <form onSubmit={handleSubmit(onRequestConfirm)} noValidate className="space-y-4">
          {bannerError ? <AlertBanner variant="danger" description={bannerError} /> : null}
          <PasswordFieldsGroup
            register={register}
            errors={errors}
            passwordValue={passwordValue}
            disabled={disabled || passwordMutation.isPending}
          />
          <div className="pt-2">
            <Button type="submit" disabled={disabled} isLoading={passwordMutation.isPending}>
              Simpan Kata Sandi
            </Button>
          </div>
        </form>
      </Card>
      <ConfirmDialog
        isOpen={Boolean(pendingValues)}
        onClose={() => setPendingValues(null)}
        onConfirm={handleConfirmPasswordChange}
        title="Konfirmasi Ubah Kata Sandi"
        description="Kata sandi baru akan langsung berlaku untuk autentikasi berikutnya."
        confirmLabel="Ya, Ubah Kata Sandi"
        isLoading={passwordMutation.isPending}
      />
    </>
  );
}
