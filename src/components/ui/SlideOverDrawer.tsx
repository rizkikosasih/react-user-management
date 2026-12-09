import type { ReactNode } from 'react';
import { DialogSurface } from './ModalDialog';

export type DrawerSize = 'md' | 'lg';

export interface SlideOverDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: DrawerSize;
  closeOnBackdrop?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

const SIZE_CLASSES: Record<DrawerSize, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl'
};

export function SlideOverDrawer({ size = 'md', ...props }: SlideOverDrawerProps) {
  return (
    <DialogSurface
      {...props}
      closeLabel="Tutup panel"
      wrapperClassName="fixed inset-0 z-50 flex justify-end"
      panelClassName={`relative z-10 flex h-full w-full flex-col border-l border-border bg-surface shadow-xl focus:outline-none ${SIZE_CLASSES[size]}`}
      headerClassName="px-5 py-4 sm:px-6"
      bodyClassName="flex-1 overflow-y-auto px-5 py-4 sm:px-6"
      footerClassName="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 py-3.5 sm:px-6"
    />
  );
}
