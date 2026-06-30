'use client';

import { translations } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';

type ReportMessageModalProps = {
  open: boolean;
  reason: string;
  details: string;
  loading?: boolean;
  onReasonChange: (value: string) => void;
  onDetailsChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
};

export default function ReportMessageModal({
  open,
  reason,
  details,
  loading = false,
  onReasonChange,
  onDetailsChange,
  onCancel,
  onSubmit,
}: ReportMessageModalProps) {
  const { language } = useLanguage();
  const t = translations[language].components.reportModal;

  if (!open) return null;

  return (
    <div className="confirm-modal-backdrop" role="presentation">
      <section
        className="confirm-modal confirm-modal-danger report-message-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-message-title"
      >
        <div className="confirm-modal-icon">!</div>

        <div className="confirm-modal-content">
          <span className="eyebrow">{t.eyebrow}</span>
          <h2 id="report-message-title">{t.title}</h2>
          <p>{t.description}</p>
        </div>

        <div className="report-message-fields">
          <label>
            {t.reasonLabel}
            <input
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder={t.reasonPlaceholder}
            />
          </label>

          <label>
            {t.detailsLabel}
            <textarea
              value={details}
              onChange={(event) => onDetailsChange(event.target.value)}
              placeholder={t.detailsPlaceholder}
              rows={4}
            />
          </label>
        </div>

        <div className="confirm-modal-actions">
          <button
            type="button"
            className="btn secondary"
            onClick={onCancel}
            disabled={loading}
          >
            {t.cancel}
          </button>

          <button
            type="button"
            className="btn danger"
            onClick={onSubmit}
            disabled={loading}
          >
            {loading ? t.submitLoading : t.submit}
          </button>
        </div>
      </section>
    </div>
  );
}
