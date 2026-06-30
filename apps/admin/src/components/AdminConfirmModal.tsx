'use client';

export type AdminConfirmVariant = 'default' | 'warning' | 'danger' | 'success';

export type AdminConfirmAction = {
  title: string;
  message: string;
  details?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: AdminConfirmVariant;
  onConfirm: () => Promise<void> | void;
};

type AdminConfirmModalProps = {
  action: AdminConfirmAction | null;
  loading?: boolean;
  onClose: () => void;
};

function getIcon(variant: AdminConfirmVariant) {
  if (variant === 'danger') return '!';
  if (variant === 'warning') return '!';
  if (variant === 'success') return '✓';
  return 'i';
}

export function AdminConfirmModal({
  action,
  loading = false,
  onClose,
}: AdminConfirmModalProps) {
  if (!action) return null;

  const variant = action.variant ?? 'default';

  async function handleConfirm() {
    await action?.onConfirm();
    onClose();
  }

  return (
    <div className="admin-confirm-overlay" role="dialog" aria-modal="true">
      <section className={`admin-confirm-modal ${variant}`}>
        <div className="admin-confirm-icon">{getIcon(variant)}</div>

        <div className="admin-confirm-content">
          <span className="admin-confirm-eyebrow">Confirmation admin</span>
          <h2>{action.title}</h2>
          <p>{action.message}</p>

          {action.details ? (
            <div className="admin-confirm-details">{action.details}</div>
          ) : null}

          <div className="admin-confirm-actions">
            <button
              type="button"
              className="admin-confirm-cancel"
              onClick={onClose}
              disabled={loading}
            >
              {action.cancelLabel ?? 'Cancel'}
            </button>

            <button
              type="button"
              className="admin-confirm-submit"
              onClick={handleConfirm}
              disabled={loading}
              autoFocus
            >
              {loading ? 'Traitement...' : action.confirmLabel ?? 'Confirm'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
