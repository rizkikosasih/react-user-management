export type SkeletonVariant = 'text' | 'rect' | 'circle';

export interface SkeletonProps {
  variant?: SkeletonVariant;
  width?: string;
  height?: string;
  lines?: number;
  className?: string;
}

const VARIANT_CLASSES: Record<SkeletonVariant, string> = {
  text: 'h-4 rounded-sm',
  rect: 'rounded-md',
  circle: 'rounded-full'
};

function TextSkeletonLines({
  lines,
  baseClass,
  width,
  height
}: {
  lines: number;
  baseClass: string;
  width?: string;
  height?: string;
}) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className={`${baseClass} ${index === lines - 1 ? 'w-3/4' : 'w-full'}`}
          style={{ width: index === lines - 1 ? undefined : width, height }}
        />
      ))}
    </div>
  );
}

export function Skeleton({
  variant = 'text',
  width,
  height,
  lines = 1,
  className = ''
}: SkeletonProps) {
  const baseClass = [
    'animate-pulse motion-reduce:animate-none bg-surface-muted',
    VARIANT_CLASSES[variant],
    className
  ]
    .filter(Boolean)
    .join(' ');

  if (variant === 'text' && lines > 1) {
    return <TextSkeletonLines lines={lines} baseClass={baseClass} width={width} height={height} />;
  }

  return <div aria-hidden="true" className={baseClass} style={{ width, height }} />;
}
