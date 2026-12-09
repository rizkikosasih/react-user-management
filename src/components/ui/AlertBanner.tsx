import {
  CircleCheck,
  CircleExclamationPoint,
  Info,
  TriangleExclamationPoint,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type AlertBannerVariant = 'info' | 'success' | 'warning' | 'danger' | 'error';

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title?: string;
  description?: string;
  children?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}

interface AlertStyle {
  container: string;
  accentText: string;
  icon: LucideIcon;
  role: 'status' | 'alert';
}

const ALERT_STYLES: Record<AlertBannerVariant, AlertStyle> = {
  info: {
    container: 'border-accent/25 bg-accent-soft text-ink',
    accentText: 'text-accent-hover',
    icon: Info,
    role: 'status'
  },
  success: {
    container: 'border-success/25 bg-success-bg text-ink',
    accentText: 'text-success',
    icon: CircleCheck,
    role: 'status'
  },
  warning: {
    container: 'border-warning/25 bg-warning-bg text-ink',
    accentText: 'text-warning',
    icon: TriangleExclamationPoint,
    role: 'alert'
  },
  danger: {
    container: 'border-danger/25 bg-danger-bg text-ink',
    accentText: 'text-danger',
    icon: CircleExclamationPoint,
    role: 'alert'
  },
  error: {
    container: 'border-danger/25 bg-danger-bg text-ink',
    accentText: 'text-danger',
    icon: CircleExclamationPoint,
    role: 'alert'
  }
};

function DismissButton({
  label,
  accentText,
  onDismiss
}: {
  label: string;
  accentText: string;
  onDismiss: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onDismiss}
      aria-label={label}
      className={`-mr-1.5 -my-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-md sm:h-8 sm:w-8 ${accentText} hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function AlertBanner({
  variant = 'info',
  title,
  description,
  children,
  onDismiss,
  dismissLabel = 'Tutup pemberitahuan',
  className = ''
}: AlertBannerProps) {
  const style = ALERT_STYLES[variant];
  const Icon = style.icon;
  const body = description ?? children;

  return (
    <div
      role={style.role}
      className={[
        'flex items-start gap-3 rounded-lg border px-4 py-3 text-sm',
        style.container,
        className
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.accentText}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? <p className={`font-semibold ${style.accentText}`}>{title}</p> : null}
        {body ? <div className="text-ink">{body}</div> : null}
      </div>
      {onDismiss ? (
        <DismissButton label={dismissLabel} accentText={style.accentText} onDismiss={onDismiss} />
      ) : null}
    </div>
  );
}
