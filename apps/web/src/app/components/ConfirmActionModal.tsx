'use client';

import { useLanguage } from '../../lib/useLanguage';

type ConfirmActionModalProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger' | 'success';
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function ConfirmActionModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  const { language } = useLanguage();

  if (!open) return null;

  return (
    <div className="confirm-modal-backdrop" role="presentation">
      <section
        className={`confirm-modal confirm-modal-${tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
      >
        <div className="confirm-modal-icon">
          {tone === 'danger' ? '!' : tone === 'success' ? '✓' : '?'}
        </div>

        <div className="confirm-modal-content">
          <span className="eyebrow">CONFIRMATION</span>
          <h2 id="confirm-action-title">{title}</h2>
          <p>{message}</p>
        </div>

        <div className="confirm-modal-actions">
          <button
            type="button"
            className="btn secondary"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            className={tone === 'danger' ? 'btn danger' : 'btn primary'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? (language === 'en' ? 'Processing...' : 'Traitement...') : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
