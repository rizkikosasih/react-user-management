import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';

export type ModalSize = 'sm' | 'md' | 'lg';

export interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: ModalSize;
  closeOnBackdrop?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

export interface DialogSurfaceProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  closeOnBackdrop?: boolean;
  closeLabel: string;
  wrapperClassName: string;
  panelClassName: string;
  headerClassName: string;
  bodyClassName: string;
  footerClassName: string;
  footer?: ReactNode;
  children: ReactNode;
}

interface DialogHeaderProps {
  titleId: string;
  descriptionId: string;
  title: string;
  description?: string;
  closeLabel: string;
  className: string;
  onClose: () => void;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl'
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapContainerFocus(event: KeyboardEvent, container: HTMLElement | null): void {
  if (event.key !== 'Tab' || !container) {
    return;
  }
  const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  if (focusables.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (!container.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && (active === first || active === container)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function createKeyDownHandler(
  onCloseRef: RefObject<() => void>,
  panelRef: RefObject<HTMLDivElement | null>
): (event: KeyboardEvent) => void {
  return (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    trapContainerFocus(event, panelRef.current);
  };
}

function useDialogEffects(
  isOpen: boolean,
  onClose: () => void,
  panelRef: RefObject<HTMLDivElement | null>
): void {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    const handleKeyDown = createKeyDownHandler(onCloseRef, panelRef);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [isOpen, panelRef]);
}

function DialogHeader({
  titleId,
  descriptionId,
  title,
  description,
  closeLabel,
  className,
  onClose
}: DialogHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-4 border-b border-border ${className}`}>
      <div className="min-w-0">
        <h2 id={titleId} className="text-base font-semibold text-ink">
          {title}
        </h2>
        {description ? (
          <p id={descriptionId} className="mt-1 text-sm text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="-mr-1.5 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-9 sm:w-9"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function DialogSurface(props: DialogSurfaceProps) {
  const {
    isOpen,
    onClose,
    title,
    description,
    closeOnBackdrop = true,
    closeLabel,
    footer,
    children
  } = props;
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogEffects(isOpen, onClose, panelRef);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className={props.wrapperClassName}>
      <div
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
        className="fixed inset-0 bg-ink/40 transition-opacity duration-150"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={props.panelClassName}
      >
        <DialogHeader
          titleId={titleId}
          descriptionId={descriptionId}
          title={title}
          description={description}
          closeLabel={closeLabel}
          className={props.headerClassName}
          onClose={onClose}
        />
        <div className={props.bodyClassName}>{children}</div>
        {footer ? <div className={props.footerClassName}>{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

export function ModalDialog({ size = 'md', ...props }: ModalDialogProps) {
  return (
    <DialogSurface
      {...props}
      closeLabel="Tutup dialog"
      wrapperClassName="fixed inset-0 z-50 flex items-center justify-center p-4"
      panelClassName={`relative z-10 flex max-h-[calc(100vh-2rem)] w-full flex-col rounded-lg border border-border bg-surface shadow-xl focus:outline-none ${SIZE_CLASSES[size]}`}
      headerClassName="px-5 py-4"
      bodyClassName="flex-1 overflow-y-auto px-5 py-4"
      footerClassName="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 py-3.5"
    />
  );
}
