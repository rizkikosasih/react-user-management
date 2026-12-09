import {
  CircleCheck,
  CircleExclamationPoint,
  Info,
  TriangleExclamationPoint,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type ToastVariant = 'info' | 'success' | 'warning' | 'danger' | 'error';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export interface ToastContainerProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
  className?: string;
}

interface ToastBadgeStyle {
  badge: string;
  icon: LucideIcon;
}

const TOAST_STYLES: Record<ToastVariant, ToastBadgeStyle> = {
  info: { badge: 'bg-accent-soft text-accent-hover', icon: Info },
  success: { badge: 'bg-success-bg text-success', icon: CircleCheck },
  warning: { badge: 'bg-warning-bg text-warning', icon: TriangleExclamationPoint },
  danger: { badge: 'bg-danger-bg text-danger', icon: CircleExclamationPoint },
  error: { badge: 'bg-danger-bg text-danger', icon: CircleExclamationPoint }
};

function ToastRow({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const style = TOAST_STYLES[toast.variant];
  const Icon = style.icon;

  return (
    <div
      role="status"
      className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border-strong bg-surface p-3.5 shadow-md"
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${style.badge}`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-semibold text-ink">{toast.title}</p>
        {toast.description ? (
          <p className="mt-0.5 text-xs text-ink-muted">{toast.description}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={`Tutup notifikasi: ${toast.title}`}
        className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-8 sm:w-8"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss, className = '' }: ToastContainerProps) {
  const containerClasses = [
    'pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2',
    className
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      aria-live="polite"
      aria-relevant="additions removals"
      aria-label="Notifikasi"
      className={containerClasses}
    >
      {toasts.map((toast) => (
        <ToastRow key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
