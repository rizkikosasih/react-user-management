import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '../ui';
import { hasPermission } from '../../config/permissions';
import type { Permission } from '../../config/permissions';
import { useAuth } from '../../contexts/AuthContext';
import type { PublicUser, Role } from '../../types/auth';

export interface GuardProps {
  children?: ReactNode;
}

export interface PermissionRouteProps {
  permission: Permission;
  children?: ReactNode;
}

interface LocationLike {
  pathname?: unknown;
  search?: unknown;
}

function getDefaultHomeRoute(role: Role): string {
  return hasPermission(role, 'users:list') ? '/users' : '/profile';
}

function isSafeInternalPath(pathname: string): boolean {
  return (
    pathname.startsWith('/') &&
    !pathname.startsWith('//') &&
    pathname !== '/login' &&
    pathname !== '/'
  );
}

function resolvePostLoginDestination(user: PublicUser, state: unknown): string {
  const defaultRoute = getDefaultHomeRoute(user.role);
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return defaultRoute;
  }
  const from = (state as { from?: LocationLike }).from;
  if (!from || typeof from.pathname !== 'string' || !isSafeInternalPath(from.pathname)) {
    return defaultRoute;
  }
  const search = typeof from.search === 'string' ? from.search : '';
  if (hasPermission(user.role, 'users:list')) {
    return `${from.pathname}${search}`;
  }
  if (from.pathname === '/profile' || from.pathname === `/users/${user.id}`) {
    return `${from.pathname}${search}`;
  }
  return defaultRoute;
}

function AuthBootstrapSkeleton() {
  return (
    <div role="status" aria-label="Memeriksa sesi pengguna" className="flex min-h-screen bg-canvas">
      <div className="hidden w-64 shrink-0 border-r border-border bg-surface p-5 lg:block">
        <Skeleton variant="rect" height="2rem" className="mb-8 w-40" />
        <Skeleton variant="text" lines={3} />
      </div>
      <div className="flex-1 p-6 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <Skeleton variant="rect" height="2.25rem" className="w-56" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton variant="rect" height="5.5rem" />
            <Skeleton variant="rect" height="5.5rem" />
            <Skeleton variant="rect" height="5.5rem" />
          </div>
          <Skeleton variant="rect" height="16rem" />
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: GuardProps) {
  const { isBootstrapping, isAuthenticated } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return <AuthBootstrapSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export function GuestOnlyRoute({ children }: GuardProps) {
  const { isBootstrapping, isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return <AuthBootstrapSkeleton />;
  }

  if (isAuthenticated && user) {
    return <Navigate to={resolvePostLoginDestination(user, location.state)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export function PermissionRoute({ permission, children }: PermissionRouteProps) {
  const { isBootstrapping, isAuthenticated, user } = useAuth();

  if (isBootstrapping) {
    return <AuthBootstrapSkeleton />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!hasPermission(user.role, permission)) {
    return <Navigate to="/profile" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export function RoleHomeRedirect() {
  const { isBootstrapping, isAuthenticated, user } = useAuth();

  if (isBootstrapping) {
    return <AuthBootstrapSkeleton />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getDefaultHomeRoute(user.role)} replace />;
}
