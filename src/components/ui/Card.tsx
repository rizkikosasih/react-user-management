import type { HTMLAttributes, ReactNode } from 'react';

export type CardPadding = 'none' | 'sm' | 'md';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: string;
  description?: string;
  actions?: ReactNode;
  padding?: CardPadding;
  children: ReactNode;
}

interface CardHeaderProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
}

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-4 sm:p-5'
};

function CardHeader({ title, description, actions }: CardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
      <div className="min-w-0">
        {title ? <h2 className="text-base font-semibold text-ink">{title}</h2> : null}
        {description ? <p className="mt-0.5 text-sm text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({
  title,
  description,
  actions,
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  const hasHeader = Boolean(title || description || actions);
  const rootClasses = ['rounded-lg border border-border bg-surface shadow-xs', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses} {...rest}>
      {hasHeader ? <CardHeader title={title} description={description} actions={actions} /> : null}
      <div className={PADDING_CLASSES[padding]}>{children}</div>
    </div>
  );
}
