'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getActionBlockedFromError,
  getActionBlockedFromUser,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  resolveStoredFrontendRole,
  type ActionBlockedInfo,
  type AuthUser,
} from '../../lib/api';
import { translations } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';
import ActionBlockedCard from '../components/ActionBlockedCard';
import ActionFeedback from '../components/ActionFeedback';
import ConfirmActionModal from '../components/ConfirmActionModal';
import AppNavbar from '../components/AppNavbar';

type ParcelStatus =
  | 'draft'
  | 'published'
  | 'matched'
  | 'booked'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | string;

type ParcelItem = {
  id: string;
  senderId?: string;
  title?: string;
  category?: string;
  description?: string;
  status?: ParcelStatus;

  weightKg?: number;
  weight?: number;

  declaredValueLocal?: number;
  declaredValueCurrency?: string;
  declaredValueUsd?: number;
  declaredValue?: number;
  valueUsd?: number;
  paymentCurrency?: string;

  departureCountry?: string;
  departureCity?: string;
  originCountry?: string;
  originCity?: string;
  fromCountry?: string;
  fromCity?: string;

  arrivalCountry?: string;
  arrivalCity?: string;
  destinationCountry?: string;
  destinationCity?: string;
  toCountry?: string;
  toCity?: string;

  recipientName?: string;
  recipientPhone?: string;
  createdAt?: string;
  updatedAt?: string;

  sender?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
};

function normalizeParcels(data: unknown): ParcelItem[] {
  if (Array.isArray(data)) {
    return data as ParcelItem[];
  }

  if (
    typeof data === 'object' &&
    data !== null &&
    'items' in data &&
    Array.isArray((data as { items: unknown }).items)
  ) {
    return (data as { items: ParcelItem[] }).items;
  }

  if (
    typeof data === 'object' &&
    data !== null &&
    'data' in data &&
    Array.isArray((data as { data: unknown }).data)
  ) {
    return (data as { data: ParcelItem[] }).data;
  }

  return [];
}

function belongsToUser(parcel: ParcelItem, user: AuthUser | null) {
  if (!user?.id || resolveStoredFrontendRole(user, getUserToken()) !== 'sender') return false;

  return parcel.senderId === user.id || parcel.sender?.id === user.id;
}

type Language = 'fr' | 'en';

function getStatusLabel(status: string | undefined, language: Language) {
  const fr: Record<string, string> = {
    draft: 'Brouillon',
    published: 'Publié',
    matched: 'Trip trouvé',
    booked: 'Réservé',
    in_transit: 'En transport',
    delivered: 'Livré',
    cancelled: 'Annulé',
  };

  const en: Record<string, string> = {
    draft: 'Draft',
    published: 'Published',
    matched: 'Matched',
    booked: 'Booked',
    in_transit: 'In transit',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };

  if (!status) return language === 'en' ? 'Unknown' : 'Inconnu';

  return language === 'en' ? en[status] ?? status : fr[status] ?? status;
}

function formatMoney(
  value?: number,
  currency?: string,
  language: Language = 'fr',
) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  const locale = language === 'en' ? 'en-US' : 'fr-FR';
  const code = currency ?? 'USD';
  const maximumFractionDigits = code === 'XOF' || code === 'XAF' ? 0 : 2;

  return `${value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  })} ${code}`;
}

function formatDate(value?: string, language: Language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getParcelWeight(parcel: ParcelItem) {
  return parcel.weightKg ?? parcel.weight;
}

function getParcelDeclaredValue(parcel: ParcelItem) {
  return (
    parcel.declaredValueLocal ??
    parcel.declaredValue ??
    parcel.declaredValueUsd ??
    parcel.valueUsd
  );
}

function getParcelCurrency(parcel: ParcelItem) {
  return parcel.declaredValueCurrency ?? parcel.paymentCurrency ?? 'USD';
}

function getParcelDeparture(parcel: ParcelItem) {
  return (
    parcel.departureCity ??
    parcel.originCity ??
    parcel.fromCity ??
    parcel.departureCountry ??
    parcel.originCountry ??
    parcel.fromCountry ??
    '—'
  );
}

function getParcelArrival(parcel: ParcelItem) {
  return (
    parcel.arrivalCity ??
    parcel.destinationCity ??
    parcel.toCity ??
    parcel.arrivalCountry ??
    parcel.destinationCountry ??
    parcel.toCountry ??
    '—'
  );
}

function canDeleteParcel(parcel: ParcelItem) {
  const status = (parcel.status ?? '').toLowerCase();

  return !['booked', 'in_transit', 'delivered'].includes(status);
}

function canEditParcel(parcel: ParcelItem) {
  const status = (parcel.status ?? '').toLowerCase();

  return !['booked', 'in_transit', 'delivered', 'cancelled'].includes(status);
}

function canFindCompatibleTrip(parcel: ParcelItem) {
  const status = (parcel.status ?? '').toLowerCase();

  return ![
    'booked',
    'in_transit',
    'delivered',
    'cancelled',
    'disputed',
  ].includes(status);
}

function getParcelCategoryLabel(category: string | undefined, language: Language) {
  const normalized = (category ?? '').toLowerCase().trim();

  const fr: Record<string, string> = {
    documents: 'Documents',
    clothes: 'Vêtements',
    clothing: 'Vêtements',
    electronics: 'Électronique',
    small_electronics: 'Petit électronique',
    'petit électronique': 'Petit électronique',
    'petit electronique': 'Petit électronique',
    personal_products: 'Produits personnels',
    'produits personnels': 'Produits personnels',
    accessories: 'Accessoires',
    accessoires: 'Accessoires',
    food: 'Alimentaire',
    medicine: 'Médicaments',
    other: 'Autre',
  };

  const en: Record<string, string> = {
    documents: 'Documents',
    clothes: 'Clothing',
    clothing: 'Clothing',
    electronics: 'Electronics',
    small_electronics: 'Small electronics',
    'petit électronique': 'Small electronics',
    'petit electronique': 'Small electronics',
    personal_products: 'Personal products',
    'produits personnels': 'Personal products',
    accessories: 'Accessories',
    accessoires: 'Accessories',
    food: 'Food',
    medicine: 'Medicine',
    other: 'Other',
  };

  if (!category) return language === 'en' ? 'Parcel' : 'Colis';

  return language === 'en' ? en[normalized] ?? category : fr[normalized] ?? category;
}

function getStatusToneClass(status: string | undefined) {
  const normalized = (status ?? '').toLowerCase();

  if (['delivered', 'completed'].includes(normalized)) return 'parcel-status-done';
  if (['cancelled', 'rejected'].includes(normalized)) return 'parcel-status-muted';
  if (['matched', 'booked', 'in_transit', 'in_progress'].includes(normalized)) return 'parcel-status-active';

  return 'parcel-status-pending';
}

export default function ParcelsPage() {
  const { language } = useLanguage();
  const t = translations[language].parcels.list;
  const sendParcelLabel = language === 'en' ? 'Send a parcel' : 'Envoyer un colis';

  const [user, setUser] = useState<AuthUser | null>(null);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [deleteLoadingId, setDeleteLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [blocked, setBlocked] = useState<ActionBlockedInfo | null>(null);

  const [confirmation, setConfirmation] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'default' | 'danger' | 'success';
    resolve: (confirmed: boolean) => void;
  } | null>(null);

  function askForConfirmation(input: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'default' | 'danger' | 'success';
  }) {
    return new Promise<boolean>((resolve) => {
      setConfirmation({
        ...input,
        resolve,
      });
    });
  }

  function closeConfirmation(confirmed: boolean) {
    if (!confirmation) return;

    confirmation.resolve(confirmed);
    setConfirmation(null);
  }

  const visibleParcels = useMemo(
    () => parcels.filter((parcel) => belongsToUser(parcel, user)),
    [parcels, user],
  );

  useEffect(() => {
    async function loadParcels() {
      const currentToken = getUserToken();
      const profile = getUserProfile();

      if (!currentToken) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);

      const tl = translations[language].parcels.list;

      let roleBlocked: ActionBlockedInfo | null = null;
      const accountBlocked = getActionBlockedFromUser(profile);

      if (accountBlocked) {
        roleBlocked = accountBlocked;
      } else if (profile && resolveStoredFrontendRole(profile, getUserToken()) !== 'sender') {
        roleBlocked = {
          code: 'SENDER_ROLE_REQUIRED',
          status: profile.accountStatus,
          title: tl.senderOnlyTitle,
          message: tl.senderOnlyMessage,
          href: '/account',
          primaryAction: {
            label: tl.senderOnlyPrimary,
            href: '/account',
            variant: 'primary',
          },
          secondaryAction: {
            label: tl.senderOnlySecondary,
            href: '/bookings',
            variant: 'secondary',
          },
        };
      }

      setBlocked(roleBlocked);
      setLoading(true);
      setError('');
      setSuccess('');

      if (roleBlocked?.code === 'SENDER_ROLE_REQUIRED') {
        setParcels([]);
        setLoading(false);
        return;
      }

      try {
        const data = await apiJson<unknown>('/parcels', {
          method: 'GET',
          token: currentToken,
        });

        setParcels(normalizeParcels(data));
      } catch (err) {
        const blockedInfo = getActionBlockedFromError(err);

        if (blockedInfo) {
          setBlocked(blockedInfo);
          setError('');
        } else {
          setError(
            getFriendlyApiErrorMessage(err, tl.errorLoad),
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadParcels();
  }, [language]);

  async function deleteParcel(parcel: ParcelItem) {
    const currentToken = getUserToken();
    const tl = translations[language].parcels.list;

    const accountBlocked = getActionBlockedFromUser(user);

    if (accountBlocked) {
      setBlocked(accountBlocked);
      setError('');
      return;
    }

    if (!canDeleteParcel(parcel)) {
      setError(tl.errorCannotDelete);
      return;
    }

    const confirmed = await askForConfirmation({
      title: tl.deleteTitle,
      message: tl.deleteMessage,
      confirmLabel: tl.deleteConfirm,
      cancelLabel: tl.deleteCancel,
      tone: 'danger',
    });

    if (!confirmed) return;

    setDeleteLoadingId(parcel.id);
    setError('');
    setSuccess('');

    try {
      await apiJson(`/parcels/${parcel.id}`, {
        method: 'DELETE',
        token: currentToken,
      });

      setParcels((current) => current.filter((item) => item.id !== parcel.id));
      setSuccess(tl.deleteSuccess);
    } catch (err) {
      const blockedInfo = getActionBlockedFromError(err);

      if (blockedInfo) {
        setBlocked(blockedInfo);
        setError('');
      } else {
        setError(
          getFriendlyApiErrorMessage(err, tl.errorDelete),
        );
      }
    } finally {
      setDeleteLoadingId('');
    }
  }

  return (
    <main className="account-page parcels-list-page" data-coligo-no-translate>
      <AppNavbar subtitle={t.navSubtitle} />

      <ConfirmActionModal
        open={Boolean(confirmation)}
        title={confirmation?.title ?? ''}
        message={confirmation?.message ?? ''}
        confirmLabel={confirmation?.confirmLabel}
        cancelLabel={confirmation?.cancelLabel}
        tone={confirmation?.tone}
        onCancel={() => closeConfirmation(false)}
        onConfirm={() => closeConfirmation(true)}
      />

      <section className="account-hero">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>

          <h1>{t.title}</h1>

          <p>{t.description}</p>

          <div className="account-hero-actions">
            {blocked?.primaryAction ? (
              <Link href={blocked.primaryAction.href} className="btn primary">
                {blocked.primaryAction.label}
              </Link>
            ) : (
              <Link href="/parcels/new" className="btn primary">
                {sendParcelLabel}
              </Link>
            )}

            <Link href="/bookings" className="btn secondary">
              {t.viewBookings}
            </Link>
          </div>
        </div>

        <div className="account-profile-card">
          <span>{t.publishedCount}</span>
          <strong>{visibleParcels.length}</strong>
          <p>{t.publishedNote}</p>
        </div>
      </section>

      <section className="parcels-section">
        {loading ? (
          <div className="account-loading">{t.loading}</div>
        ) : null}

        <ActionBlockedCard blocked={blocked} />

        <ActionFeedback type="error" message={error} onDismiss={() => setError('')} />
        <ActionFeedback type="success" message={success} onDismiss={() => setSuccess('')} />

        {!loading && !error && visibleParcels.length === 0 ? (
          <div className="empty-state-card">
            <h2>{t.emptyTitle}</h2>

            <p>{t.emptyDescription}</p>

            <div className="empty-state-actions">
              {blocked?.primaryAction ? (
                <Link href={blocked.primaryAction.href} className="btn primary">
                  {blocked.primaryAction.label}
                </Link>
              ) : (
                <Link href="/parcels/new" className="btn primary">
                  {sendParcelLabel}
                </Link>
              )}

              <Link href="/account" className="btn secondary">
                {t.backToAccount}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && !error && visibleParcels.length > 0 ? (
          <div className="parcels-list">
            {visibleParcels.map((parcel) => (
              <article className="parcel-list-card" key={parcel.id}>
                <div className="parcels-card-header">
                  <div className="parcel-list-main">
                    <span className={`account-card-label ${getStatusToneClass(parcel.status)}`}>
                      {getStatusLabel(parcel.status, language)}
                    </span>

                    <h2>{getParcelCategoryLabel(parcel.category, language)}</h2>

                    <p>
                      {getParcelDeparture(parcel)} → {getParcelArrival(parcel)}
                    </p>
                  </div>

                  <span className="parcels-card-date">{formatDate(parcel.createdAt, language)}</span>
                </div>

                <div className="parcel-list-details">
                  <div>
                    <span>{t.cardTitleLabel}</span>
                    <strong>{parcel.title ?? '—'}</strong>
                  </div>

                  <div>
                    <span>{t.cardWeightLabel}</span>
                    <strong>
                      {typeof getParcelWeight(parcel) === 'number'
                        ? `${getParcelWeight(parcel)} kg`
                        : '—'}
                    </strong>
                  </div>

                  <div>
                    <span>{t.cardValueLabel}</span>
                    <strong>
                      {formatMoney(
                        getParcelDeclaredValue(parcel),
                        getParcelCurrency(parcel),
                        language,
                      )}
                    </strong>
                  </div>
                </div>

                <div className="parcel-list-description">
                  <span>{t.cardDescriptionLabel}</span>
                  <p>{parcel.description ?? '—'}</p>
                </div>

                {canEditParcel(parcel) || canFindCompatibleTrip(parcel) || canDeleteParcel(parcel) ? (
                  <div className="parcel-list-actions">
                    <div className="parcels-card-actions-main">
                      {canFindCompatibleTrip(parcel) ? (
                        <Link href={`/matching?parcelId=${parcel.id}`} className="btn primary">
                          {t.findTrip}
                        </Link>
                      ) : null}

                      {canEditParcel(parcel) ? (
                        <Link href={`/parcels/${parcel.id}/edit`} className="btn secondary">
                          {t.edit}
                        </Link>
                      ) : null}
                    </div>

                    {canDeleteParcel(parcel) ? (
                      <button
                        type="button"
                        className="btn danger"
                        disabled={deleteLoadingId === parcel.id}
                        onClick={() => deleteParcel(parcel)}
                      >
                        {deleteLoadingId === parcel.id ? t.deleting : t.delete}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
