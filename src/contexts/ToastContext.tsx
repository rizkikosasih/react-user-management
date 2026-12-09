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

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export interface ShowToastInput {
  variant?: ToastVariant;
  title: string;
  description?: string;
  durationMs?: number;
}

export interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (input: ShowToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
}

const DEFAULT_TOAST_DURATION_MS = 5000;
const MAX_ACTIVE_TOASTS = 5;

const ToastContext = createContext<ToastContextValue | null>(null);

export interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const counterRef = useRef(0);

  const clearTimerById = useCallback((id: string) => {
    const timerId = timersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimerById(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimerById]
  );

  const clearToasts = useCallback(() => {
    for (const timerId of timersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const showToast = useCallback(
    (input: ShowToastInput): string => {
      counterRef.current += 1;
      const id = `toast-${counterRef.current}-${Date.now()}`;
      const durationMs = input.durationMs ?? DEFAULT_TOAST_DURATION_MS;
      const item: ToastItem = {
        id,
        variant: input.variant ?? 'info',
        title: input.title,
        description: input.description
      };

      setToasts((prev) => {
        const combined = [...prev, item];
        if (combined.length <= MAX_ACTIVE_TOASTS) {
          return combined;
        }
        const evicted = combined.slice(0, combined.length - MAX_ACTIVE_TOASTS);
        for (const oldItem of evicted) {
          clearTimerById(oldItem.id);
        }
        return combined.slice(combined.length - MAX_ACTIVE_TOASTS);
      });

      if (durationMs > 0) {
        const timerId = window.setTimeout(() => {
          dismissToast(id);
        }, durationMs);
        timersRef.current.set(id, timerId);
      }

      return id;
    },
    [clearTimerById, dismissToast]
  );

  const success = useCallback(
    (title: string, description?: string) => showToast({ variant: 'success', title, description }),
    [showToast]
  );

  const error = useCallback(
    (title: string, description?: string) => showToast({ variant: 'error', title, description }),
    [showToast]
  );

  const warning = useCallback(
    (title: string, description?: string) => showToast({ variant: 'warning', title, description }),
    [showToast]
  );

  const info = useCallback(
    (title: string, description?: string) => showToast({ variant: 'info', title, description }),
    [showToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      showToast,
      dismissToast,
      clearToasts,
      success,
      error,
      warning,
      info
    }),
    [toasts, showToast, dismissToast, clearToasts, success, error, warning, info]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast harus digunakan di dalam ToastProvider');
  }
  return context;
}
