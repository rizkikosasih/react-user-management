import type { ReactNode } from 'react';

export type BadgeVariant =
  'admin' | 'user' | 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  children?: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  admin: 'bg-accent-soft text-accent-hover border-accent/25',
  user: 'bg-surface-muted text-ink border-border-strong',
  neutral: 'bg-surface-muted text-ink border-border',
  accent: 'bg-accent-soft text-accent-hover border-accent/25',
  success: 'bg-success-bg text-success border-success/25',
  warning: 'bg-warning-bg text-warning border-warning/25',
  danger: 'bg-danger-bg text-danger border-danger/25'
};

const DEFAULT_LABELS: Partial<Record<BadgeVariant, string>> = {
  admin: 'Admin',
  user: 'User'
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  const classes = [
    'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium leading-4',
    VARIANT_CLASSES[variant],
    className
  ]
    .filter(Boolean)
    .join(' ');

  return <span className={classes}>{children ?? DEFAULT_LABELS[variant]}</span>;
}
