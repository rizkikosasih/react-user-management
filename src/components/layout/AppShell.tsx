import { LogOut, Menu, ShieldCheck, UserCog, Users, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { hasPermission } from '../../config/permissions';
import { useAuth } from '../../contexts/AuthContext';
import type { PublicUser } from '../../types/auth';
import { Badge, Button } from '../ui';

export interface AppShellProps {
  children?: ReactNode;
}

interface NavItemConfig {
  to: string;
  label: string;
  icon: typeof Users;
}

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent-soft text-accent-hover">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
      </div>
      <span className="text-sm font-semibold tracking-tight text-ink">User Management System</span>
    </div>
  );
}

function NavigationList({
  items,
  onNavigate
}: {
  items: readonly NavItemConfig[];
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navigasi utama" className="flex-1 space-y-1 px-3 py-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              [
                'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-10',
                isActive
                  ? 'bg-accent-soft text-accent-hover font-semibold'
                  : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
              ].join(' ')
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

function SidebarFooter({
  user,
  isLoggingOut,
  onLogout
}: {
  user: PublicUser;
  isLoggingOut: boolean;
  onLogout: () => void;
}) {
  return (
    <div className="border-t border-border p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
          <p className="truncate font-mono text-xs text-ink-muted">@{user.username}</p>
        </div>
        <Badge variant={user.role} className="shrink-0" />
      </div>
      <Button variant="secondary" size="sm" fullWidth isLoading={isLoggingOut} onClick={onLogout}>
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>Keluar</span>
      </Button>
    </div>
  );
}

function DrawerHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
      <BrandMark />
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup menu navigasi"
        aria-expanded="true"
        className="flex h-11 w-11 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function MobileNavigationDrawer({
  isOpen,
  items,
  user,
  isLoggingOut,
  onClose,
  onLogout
}: {
  isOpen: boolean;
  items: readonly NavItemConfig[];
  user: PublicUser | null;
  isLoggingOut: boolean;
  onClose: () => void;
  onLogout: () => void;
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex lg:hidden">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-ink/40 transition-opacity duration-150"
      />
      <aside
        id="mobile-navigation-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu navigasi"
        className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl"
      >
        <DrawerHeader onClose={onClose} />
        <NavigationList items={items} onNavigate={onClose} />
        {user ? (
          <SidebarFooter user={user} isLoggingOut={isLoggingOut} onLogout={onLogout} />
        ) : null}
      </aside>
    </div>
  );
}

function DesktopSidebar({
  items,
  user,
  isLoggingOut,
  onLogout
}: {
  items: readonly NavItemConfig[];
  user: PublicUser | null;
  isLoggingOut: boolean;
  onLogout: () => void;
}) {
  return (
    <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
      <div className="border-b border-border px-5 py-4">
        <BrandMark />
      </div>
      <NavigationList items={items} />
      {user ? <SidebarFooter user={user} isLoggingOut={isLoggingOut} onLogout={onLogout} /> : null}
    </aside>
  );
}

function MobileTopBar({
  isMobileOpen,
  onToggle,
  menuButtonRef
}: {
  isMobileOpen: boolean;
  onToggle: () => void;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface px-4 py-2.5 lg:hidden">
      <BrandMark />
      <button
        ref={menuButtonRef}
        type="button"
        onClick={onToggle}
        aria-expanded={isMobileOpen}
        aria-controls="mobile-navigation-drawer"
        aria-label="Menu navigasi"
        className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
    </header>
  );
}

function SkipToMainLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-md"
    >
      Lewati ke konten utama
    </a>
  );
}

export function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [openedPath, setOpenedPath] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  const isMobileOpen = openedPath === location.pathname;
  const navItems: NavItemConfig[] = [
    ...(user && hasPermission(user.role, 'users:list')
      ? [{ to: '/users', label: 'Daftar Pengguna', icon: Users }]
      : []),
    { to: '/profile', label: 'Profil Saya', icon: UserCog }
  ];

  const closeMobile = useCallback(() => {
    setOpenedPath(null);
    window.requestAnimationFrame(() => {
      menuButtonRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!isMobileOpen) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, closeMobile]);

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }, [logout, navigate]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas lg:flex-row">
      <SkipToMainLink />
      <DesktopSidebar
        items={navItems}
        user={user}
        isLoggingOut={isLoggingOut}
        onLogout={handleLogout}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar
          isMobileOpen={isMobileOpen}
          onToggle={() =>
            setOpenedPath((prev) => (prev === location.pathname ? null : location.pathname))
          }
          menuButtonRef={menuButtonRef}
        />
        <MobileNavigationDrawer
          isOpen={isMobileOpen}
          items={navItems}
          user={user}
          isLoggingOut={isLoggingOut}
          onClose={closeMobile}
          onLogout={handleLogout}
        />
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}
