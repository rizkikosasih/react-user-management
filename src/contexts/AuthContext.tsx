import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import {
  login as loginRequest,
  logout as logoutRequest,
  refreshSession
} from '../services/auth.service';
import { setSessionUpdater, setUnauthorizedHandler } from '../services/http-client';
import type { AuthSession, AuthStatus, LoginPayload, PublicUser } from '../types/auth';

export interface AuthContextValue {
  status: AuthStatus;
  user: PublicUser | null;
  expiredAt: string | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  login: (payload: LoginPayload) => Promise<AuthSession>;
  logout: () => Promise<void>;
  syncCurrentUser: (user: PublicUser) => void;
}

const PROACTIVE_REFRESH_LEAD_MS = 2 * 60 * 1000;
const MAX_TIMEOUT_MS = 2_147_483_647;

function calculateProactiveDelay(expiredAt: string): number | null {
  const expiresAtMs = Date.parse(expiredAt);
  if (Number.isNaN(expiresAtMs)) {
    return null;
  }
  const remainingMs = expiresAtMs - Date.now();
  if (remainingMs <= 0) {
    return null;
  }
  if (remainingMs <= PROACTIVE_REFRESH_LEAD_MS) {
    return Math.max(Math.floor(remainingMs / 2), 1000);
  }
  return Math.min(remainingMs - PROACTIVE_REFRESH_LEAD_MS, MAX_TIMEOUT_MS);
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('bootstrapping');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [expiredAt, setExpiredAt] = useState<string | null>(null);

  const bootstrapPromiseRef = useRef<Promise<AuthSession> | null>(null);
  const sessionVersionRef = useRef(0);

  const applySession = useCallback((session: AuthSession) => {
    sessionVersionRef.current += 1;
    setUser(session.user);
    setExpiredAt(session.expiredAt);
    setStatus('authenticated');
  }, []);

  const resetToUnauthenticated = useCallback(() => {
    sessionVersionRef.current += 1;
    setUser(null);
    setExpiredAt(null);
    setStatus('unauthenticated');
  }, []);

  useEffect(() => {
    let active = true;
    const unsubSession = setSessionUpdater((session) => {
      if (active) {
        applySession(session);
      }
    });
    const unsubUnauthorized = setUnauthorizedHandler(() => {
      if (active) {
        resetToUnauthenticated();
      }
    });

    const mountVersion = sessionVersionRef.current;
    if (!bootstrapPromiseRef.current) {
      bootstrapPromiseRef.current = refreshSession();
    }

    bootstrapPromiseRef.current
      .then((session) => {
        if (active && sessionVersionRef.current === mountVersion) {
          applySession(session);
        }
      })
      .catch(() => {
        if (active && sessionVersionRef.current === mountVersion) {
          resetToUnauthenticated();
        }
      });

    return () => {
      active = false;
      unsubSession();
      unsubUnauthorized();
    };
  }, [applySession, resetToUnauthenticated]);

  useEffect(() => {
    if (status !== 'authenticated' || !expiredAt) {
      return;
    }
    const delayMs = calculateProactiveDelay(expiredAt);
    if (delayMs === null) {
      return;
    }

    let active = true;
    const activeVersion = sessionVersionRef.current;
    const timerId = window.setTimeout(() => {
      void refreshSession()
        .then((nextSession) => {
          if (active && sessionVersionRef.current === activeVersion) {
            applySession(nextSession);
          }
        })
        .catch(() => {});
    }, delayMs);

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [status, expiredAt, applySession]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthSession> => {
      const session = await loginRequest(payload);
      applySession(session);
      return session;
    },
    [applySession]
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest();
    } finally {
      resetToUnauthenticated();
    }
  }, [resetToUnauthenticated]);

  const syncCurrentUser = useCallback((nextUser: PublicUser) => {
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      expiredAt,
      isAuthenticated: status === 'authenticated' && user !== null,
      isBootstrapping: status === 'bootstrapping',
      login,
      logout,
      syncCurrentUser
    }),
    [status, user, expiredAt, login, logout, syncCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return context;
}
