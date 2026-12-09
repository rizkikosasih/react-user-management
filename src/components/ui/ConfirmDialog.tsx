import { Button } from './Button';
import { ModalDialog } from './ModalDialog';

export interface ConfirmDetailItem {
  label: string;
  value: string;
}

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  details?: readonly ConfirmDetailItem[];
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  isLoading?: boolean;
}

function ConfirmDetailsList({ details }: { details: readonly ConfirmDetailItem[] }) {
  return (
    <dl className="divide-y divide-border rounded-md border border-border bg-surface-muted/60 text-sm">
      {details.map((item) => (
        <div key={item.label} className="flex items-center justify-between gap-4 px-3.5 py-2">
          <dt className="text-ink-muted">{item.label}</dt>
          <dd className="truncate font-medium text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  details,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  confirmVariant = 'primary',
  isLoading = false
}: ConfirmDialogProps) {
  const handleClose = () => {
    if (!isLoading) {
      onClose();
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      description={description}
      size="sm"
      closeOnBackdrop={!isLoading}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} isLoading={isLoading} onClick={() => void onConfirm()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {details && details.length > 0 ? <ConfirmDetailsList details={details} /> : null}
    </ModalDialog>
  );
}
