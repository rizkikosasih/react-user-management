import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import {
  GuestOnlyRoute,
  PermissionRoute,
  ProtectedRoute,
  RoleHomeRedirect
} from './components/layout/RouteGuards';
import { ToastContainer } from './components/ui';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { UserDetailPage } from './pages/UserDetailPage';
import { UsersDashboardPage } from './pages/UsersDashboardPage';
import { ApiError } from './types/api';

export interface AppProvidersProps {
  children: ReactNode;
  queryClient?: QueryClient;
}

function buildDefaultQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
            return false;
          }
          return failureCount < 1;
        }
      },
      mutations: {
        retry: false
      }
    }
  });
}

function ToastViewport() {
  const { toasts, dismissToast } = useToast();
  return <ToastContainer toasts={toasts} onDismiss={dismissToast} />;
}

export function AppProviders({ children, queryClient }: AppProvidersProps) {
  const [defaultClient] = useState(buildDefaultQueryClient);
  const activeClient = queryClient ?? defaultClient;

  return (
    <QueryClientProvider client={activeClient}>
      <ToastProvider>
        <AuthProvider>
          {children}
          <ToastViewport />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RoleHomeRedirect />} />
      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route element={<PermissionRoute permission="users:list" />}>
            <Route path="/users" element={<UsersDashboardPage />} />
          </Route>
          <Route path="/users/:id" element={<UserDetailPage mode="detail" />} />
          <Route path="/profile" element={<UserDetailPage mode="profile" />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  );
}

export default App;
