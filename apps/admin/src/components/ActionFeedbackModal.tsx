'use client';

type ActionFeedbackVariant = 'success' | 'error' | 'warning' | 'info';

export type ActionFeedbackModalState = {
  variant: ActionFeedbackVariant;
  title: string;
  message: string;
  details?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
  onSecondary?: () => void;
};

type ActionFeedbackModalProps = {
  feedback: ActionFeedbackModalState | null;
  onClose: () => void;
};

function getIcon(variant: ActionFeedbackVariant) {
  if (variant === 'success') return '✓';
  if (variant === 'error') return '!';
  if (variant === 'warning') return '!';
  return 'i';
}

export function ActionFeedbackModal({
  feedback,
  onClose,
}: ActionFeedbackModalProps) {
  if (!feedback) return null;

  const primaryLabel = feedback.primaryLabel ?? 'Continue';

  function handlePrimary() {
    if (feedback?.onPrimary) {
      feedback.onPrimary();
      return;
    }

    onClose();
  }

  function handleSecondary() {
    if (feedback?.onSecondary) {
      feedback.onSecondary();
      return;
    }

    onClose();
  }

  return (
    <div className="action-feedback-overlay" role="dialog" aria-modal="true">
      <div className={`action-feedback-modal ${feedback.variant}`}>
        <div className="action-feedback-icon">{getIcon(feedback.variant)}</div>

        <div className="action-feedback-content">
          <span className="action-feedback-eyebrow">
            {feedback.variant === 'success'
              ? 'Action confirmed'
              : feedback.variant === 'error'
                ? 'Action unable'
                : feedback.variant === 'warning'
                  ? 'Attention requise'
                  : 'Information'}
          </span>

          <h2>{feedback.title}</h2>

          <p>{feedback.message}</p>

          {feedback.details ? (
            <div className="action-feedback-details">{feedback.details}</div>
          ) : null}

          <div className="action-feedback-actions">
            {feedback.secondaryLabel ? (
              <button
                type="button"
                className="action-feedback-secondary"
                onClick={handleSecondary}
              >
                {feedback.secondaryLabel}
              </button>
            ) : null}

            <button
              type="button"
              className="action-feedback-primary"
              onClick={handlePrimary}
              autoFocus
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}