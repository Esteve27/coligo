'use client';

import Link from 'next/link';
import type { ActionBlockedInfo } from '../../lib/api';
import { translations } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';

type ActionBlockedCardProps = {
  blocked: ActionBlockedInfo | null;
  compact?: boolean;
  title?: string;
};

function formatRestrictedUntil(value?: string, language = 'fr') {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ActionBlockedCard({
  blocked,
  compact = false,
  title,
}: ActionBlockedCardProps) {
  if (!blocked) return null;

  const { language } = useLanguage();
  const t = translations[language].components.actionBlocked;
  const primaryAction = blocked.primaryAction;
  const secondaryAction = blocked.secondaryAction;
  const restrictedUntil = formatRestrictedUntil(blocked.restrictedUntil, language);

  function translateLabel(label: string) {
    return label
      .replace('Verify my identity', t.verifyIdentity)
      .replace('View my account', t.viewAccount);
  }

  return (
    <section
      className={
        compact
          ? 'action-blocked-card action-blocked-card-compact'
          : 'action-blocked-card'
      }
    >
      <div className="action-blocked-icon">!</div>

      <div className="action-blocked-content">
        <span className="eyebrow">{t.eyebrow}</span>

        <h2>{title ?? blocked.title}</h2>

        <p>{blocked.message}</p>

        {blocked.reason ? (
          <div className="action-blocked-reason">
            <span>{t.reason}</span>
            <strong>{blocked.reason}</strong>
          </div>
        ) : null}

        {restrictedUntil ? (
          <div className="action-blocked-reason">
            <span>{t.expectedEnd}</span>
            <strong>{restrictedUntil}</strong>
          </div>
        ) : null}

        <div className="action-blocked-actions">
          {primaryAction ? (
            <Link
              href={primaryAction.href}
              className={
                primaryAction.variant === 'primary'
                  ? 'btn primary'
                  : 'btn secondary'
              }
            >
              {translateLabel(primaryAction.label)}
            </Link>
          ) : null}

          {secondaryAction ? (
            <Link
              href={secondaryAction.href}
              className={
                secondaryAction.variant === 'primary'
                  ? 'btn primary'
                  : 'btn secondary'
              }
            >
              {translateLabel(secondaryAction.label)}
            </Link>
          ) : null}
        </div>

        {blocked.code ? (
          <small className="action-blocked-code">{t.code} : {blocked.code}</small>
        ) : null}
      </div>
    </section>
  );
}
