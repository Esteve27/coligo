'use client';

import { translations } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';

type ActionFeedbackProps = {
  type: 'success' | 'error' | 'info' | 'warning';
  title?: string;
  message?: string;
  onDismiss?: () => void;
};

export default function ActionFeedback({
  type,
  title,
  message,
  onDismiss,
}: ActionFeedbackProps) {
  const { language } = useLanguage();
  const t = translations[language].components.actionFeedback;

  if (!message) return null;

  const defaultTitles: Record<ActionFeedbackProps['type'], string> = {
    success: t.success,
    error: t.error,
    info: t.info,
    warning: t.warning,
  };

  return (
    <div className={`action-feedback action-feedback-${type}`} role="status">
      <div className="action-feedback-icon">
        {type === 'success' ? '✓' : type === 'error' ? '!' : 'i'}
      </div>

      <div className="action-feedback-content">
        <strong>{title ?? defaultTitles[type]}</strong>
        <p>{message}</p>
      </div>

      {onDismiss ? (
        <button
          type="button"
          className="action-feedback-close"
          onClick={onDismiss}
          aria-label={t.close}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
