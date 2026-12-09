import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertBanner, Button, Card, InputField, PasswordField } from '../components/ui';
import { hasPermission } from '../config/permissions';
import { useAuth } from '../contexts/AuthContext';
import { loginSchema, type LoginFormValues } from '../schemas/auth.schema';
import { ApiError } from '../types/api';
import { applyApiValidationErrors, getApiErrorMessage } from '../utils/error-mapper';

function resolvePostLoginPath(role: 'admin' | 'user', state: unknown): string {
  const defaultRoute = hasPermission(role, 'users:list') ? '/users' : '/profile';
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return defaultRoute;
  }
  const from = (state as { from?: { pathname?: unknown; search?: unknown } }).from;
  if (!from || typeof from.pathname !== 'string') {
    return defaultRoute;
  }
  const pathname = from.pathname;
  if (
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname === '/login' ||
    pathname === '/'
  ) {
    return defaultRoute;
  }
  if (!hasPermission(role, 'users:list') && pathname !== '/profile') {
    return defaultRoute;
  }
  const search = typeof from.search === 'string' ? from.search : '';
  return `${pathname}${search}`;
}

function LoginHeader() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-accent-hover shadow-xs">
        <LockKeyhole className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Masuk ke Sistem</h1>
        <p className="text-sm text-ink-muted">Masukkan username dan kata sandi akun Anda.</p>
      </div>
    </div>
  );
}

function LoginFormFields({
  register,
  errors
}: {
  register: ReturnType<typeof useForm<LoginFormValues>>['register'];
  errors: ReturnType<typeof useForm<LoginFormValues>>['formState']['errors'];
}) {
  return (
    <>
      <InputField
        label="Username"
        autoComplete="username"
        placeholder="Masukkan username"
        required
        error={errors.username?.message}
        {...register('username')}
      />
      <PasswordField
        label="Kata sandi"
        autoComplete="current-password"
        placeholder="Masukkan kata sandi"
        required
        error={errors.password?.message}
        {...register('password')}
      />
    </>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: ''
    }
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await login(values);
      navigate(resolvePostLoginPath(session.user.role, location.state), { replace: true });
    } catch (error) {
      const hasFieldErrors = applyApiValidationErrors(error, setError, ['username', 'password']);
      if (error instanceof ApiError && error.status === 401) {
        setServerError('Username atau kata sandi salah.');
        return;
      }
      if (!hasFieldErrors) {
        setServerError(getApiErrorMessage(error));
      }
    }
  };

  const bannerMessage = serverError ?? errors.root?.message ?? null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent-soft text-accent-hover">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-ink">
            User Management System
          </span>
        </div>
        <LoginHeader />
        <Card padding="md">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {bannerMessage ? <AlertBanner variant="danger" description={bannerMessage} /> : null}
            <LoginFormFields register={register} errors={errors} />
            <div className="pt-1">
              <Button type="submit" fullWidth isLoading={isSubmitting}>
                Masuk
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
