'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import {
  AdminApiError,
  fetchAdminJson,
  formatDate,
  formatMoney,
  getSavedToken,
} from '../../lib/api';

type DisputeStatus =
  | 'open'
  | 'under_review'
  | 'resolved'
  | 'rejected'
  | 'cancelled'
  | string;

type DisputeResolution =
  | 'none'
  | 'refund_sender'
  | 'release_traveler_payment'
  | 'partial_refund'
  | 'close_no_action'
  | string;

type DisputePerson = {
  firstName?: string;
  lastName?: string;
  email?: string;
};

type DisputeItem = {
  id: string;
  bookingId?: string;
  senderId?: string;
  travelerId?: string;
  openedById?: string;
  reason?: string;
  message?: string;
  status?: DisputeStatus;
  resolution?: DisputeResolution;
  adminNote?: string;
  partialRefundUsd?: number;
  evidenceUrls?: string[];
  resolvedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  sender?: DisputePerson;
  traveler?: DisputePerson;
  openedBy?: DisputePerson;
  booking?: {
    id?: string;
    status?: string;
    paymentStatus?: string;
    priceUsd?: number;
    travelerPayoutUsd?: number;
    deliveryConfirmedAt?: string | null;
  };
};

type Decision = {
  resolution: DisputeResolution;
  adminNote: string;
  partialRefundUsd: string;
};

type DecisionState = Record<string, Decision>;

const CLOSED_STATUSES = ['resolved', 'rejected', 'cancelled'];

function getPersonName(person?: DisputePerson) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || '—';
}

function getReasonLabel(reason?: string) {
  const labels: Record<string, string> = {
    parcel_not_delivered: 'Colis non livré',
    not_delivered: 'Colis non livré',
    parcel_damaged: 'Colis endommagé',
    damaged_parcel: 'Colis endommagé',
    wrong_item: 'Mauvais article',
    payment_issue: 'Problème de paiement',
    traveler_no_show: 'Voyageur absent',
    sender_no_show: 'Expéditeur absent',
    prohibited_item: 'Objet interdit',
    late_delivery: 'Livraison en retard',
    lost_parcel: 'Colis perdu',
    other: 'Autre',
  };

  return labels[reason ?? 'other'] ?? reason ?? 'Autre';
}

/** « rejected » désigne en base une clôture neutre : on ne dit jamais « rejeté ». */
function getStatusLabel(status?: string) {
  const labels: Record<string, string> = {
    open: 'Ouvert',
    under_review: 'En cours d’analyse',
    resolved: 'Résolu',
    rejected: 'Clôturé sans action',
    cancelled: 'Annulé',
  };

  return labels[status ?? 'open'] ?? status ?? 'Ouvert';
}

function getStatusBadgeClass(status?: string) {
  const value = status ?? 'open';

  if (value === 'resolved') return 'badge-success';
  if (value === 'under_review') return 'badge-warning';
  if (value === 'rejected' || value === 'cancelled') return 'badge-muted';

  return 'badge-warning';
}

function getResolutionLabel(resolution?: string) {
  const labels: Record<string, string> = {
    none: 'Aucune décision',
    refund_sender: 'Rembourser l’expéditeur',
    release_traveler_payment: 'Rendre le paiement voyageur libérable',
    partial_refund: 'Remboursement partiel',
    close_no_action: 'Clôturer sans action',
  };

  return labels[resolution ?? 'none'] ?? resolution ?? 'Aucune décision';
}

/** Conséquence réelle de chaque décision, sans promettre de virement. */
function getResolutionEffect(resolution?: string) {
  const effects: Record<string, string> = {
    refund_sender:
      'Remboursement Stripe complet de l’expéditeur. La réservation est annulée.',
    release_traveler_payment:
      'Un payout est créé au statut PAYABLE : le versement reste à traiter par l’équipe. Aucun transfert automatique. Nécessite une livraison confirmée.',
    partial_refund:
      'Remboursement Stripe partiel de l’expéditeur. Aucune livraison n’est confirmée automatiquement.',
    close_no_action: 'Aucune action financière. Le dossier est clôturé.',
  };

  return effects[resolution ?? 'none'] ?? '';
}

function getPaymentStatusLabel(status?: string) {
  const labels: Record<string, string> = {
    unpaid: 'Non payé',
    pending: 'En attente',
    paid: 'Payé (sous séquestre)',
    released: 'Libérable — versement à traiter',
    refunded: 'Remboursé',
    failed: 'Échoué',
  };

  return labels[status ?? ''] ?? status ?? '—';
}

function getBookingStatusLabel(status?: string) {
  const labels: Record<string, string> = {
    pending: 'En attente',
    accepted: 'Acceptée',
    picked_up: 'Colis récupéré',
    in_transit: 'En transit',
    delivered: 'Livrée',
    cancelled: 'Annulée',
    disputed: 'En litige',
  };

  return labels[status ?? ''] ?? status ?? '—';
}

function isClosed(dispute: DisputeItem) {
  return CLOSED_STATUSES.includes(dispute.status ?? '');
}

function getApiErrorMessage(err: unknown, fallback: string) {
  if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
    return 'Accès administrateur requis.';
  }

  return err instanceof Error ? err.message : fallback;
}

export default function AdminDisputesPage() {
  const [token, setToken] = useState('');
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [decisionState, setDecisionState] = useState<DecisionState>({});
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  const stats = useMemo(() => {
    return {
      total: disputes.length,
      open: disputes.filter((item) => item.status === 'open').length,
      review: disputes.filter((item) => item.status === 'under_review').length,
      resolved: disputes.filter((item) => item.status === 'resolved').length,
      closed: disputes.filter((item) => item.status === 'rejected').length,
    };
  }, [disputes]);

  useEffect(() => {
    const savedToken = getSavedToken();
    setToken(savedToken);

    if (savedToken) {
      loadDisputes(savedToken);
    }
  }, []);

  function getDecision(disputeId: string): Decision {
    return (
      decisionState[disputeId] ?? {
        resolution: 'close_no_action',
        adminNote: '',
        partialRefundUsd: '',
      }
    );
  }

  function updateDecision(
    disputeId: string,
    key: keyof Decision,
    value: string,
  ) {
    setDecisionState((current) => ({
      ...current,
      [disputeId]: {
        ...getDecision(disputeId),
        [key]: value,
      },
    }));
  }

  async function loadDisputes(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken.trim()) {
      setError('Accès administrateur requis.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const data = await fetchAdminJson<DisputeItem[]>('/disputes', currentToken);

      setDisputes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Impossible de charger les litiges.'));
    } finally {
      setLoading(false);
    }
  }

  function askMarkUnderReview(dispute: DisputeItem) {
    if (actionLoadingId) return;

    setConfirmAction({
      title: 'Mettre le litige en analyse',
      message:
        'Le dossier sera marqué comme étant en cours d’analyse. Les deux parties seront notifiées.',
      details: `Expéditeur : ${getPersonName(dispute.sender)}
Voyageur : ${getPersonName(dispute.traveler)}
Motif : ${getReasonLabel(dispute.reason)}`,
      confirmLabel: 'Mettre en analyse',
      variant: 'warning',
      onConfirm: () => performMarkUnderReview(dispute),
    });
  }

  async function performMarkUnderReview(dispute: DisputeItem) {
    setActionLoadingId(dispute.id);
    setError('');
    setSuccess('');

    try {
      const currentToken = getSavedToken();

      if (!currentToken) {
        throw new Error('Accès administrateur requis.');
      }

      await fetchAdminJson(`/disputes/${dispute.id}/review`, currentToken, {
        method: 'PATCH',
      });

      await loadDisputes(currentToken);
      setSuccess('Litige mis en analyse.');
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Impossible de mettre ce litige en analyse.'),
      );
    } finally {
      setActionLoadingId('');
    }
  }

  function askResolve(dispute: DisputeItem) {
    if (actionLoadingId) return;

    const decision = getDecision(dispute.id);

    if (decision.resolution === 'partial_refund') {
      const amount = Number(decision.partialRefundUsd);

      if (!decision.partialRefundUsd.trim() || !Number.isFinite(amount) || amount <= 0) {
        setError(
          'Indiquez un montant de remboursement partiel supérieur à 0 avant de trancher.',
        );
        return;
      }

      const paidAmount = Number(dispute.booking?.priceUsd ?? 0);

      if (paidAmount > 0 && amount >= paidAmount) {
        setError(
          'Le remboursement partiel doit être inférieur au montant payé. Utilisez « Rembourser l’expéditeur » pour un remboursement complet.',
        );
        return;
      }
    }

    if (
      decision.resolution === 'release_traveler_payment' &&
      !dispute.booking?.deliveryConfirmedAt
    ) {
      setError(
        'Aucune livraison confirmée sur cette réservation : le paiement voyageur ne peut pas être rendu libérable. Choisissez une autre décision.',
      );
      return;
    }

    setConfirmAction({
      title: 'Appliquer la décision',
      message: `${getResolutionLabel(decision.resolution)} — ${getResolutionEffect(
        decision.resolution,
      )}`,
      details: `Expéditeur : ${getPersonName(dispute.sender)}
Voyageur : ${getPersonName(dispute.traveler)}
Note admin : ${decision.adminNote.trim() || 'Aucune note'}`,
      confirmLabel: 'Appliquer la décision',
      variant:
        decision.resolution === 'refund_sender' ||
        decision.resolution === 'partial_refund'
          ? 'danger'
          : 'warning',
      onConfirm: () => performResolve(dispute, decision),
    });
  }

  async function performResolve(dispute: DisputeItem, decision: Decision) {
    setActionLoadingId(dispute.id);
    setError('');
    setSuccess('');

    try {
      const currentToken = getSavedToken();

      if (!currentToken) {
        throw new Error('Accès administrateur requis.');
      }

      await fetchAdminJson(`/disputes/${dispute.id}/resolve`, currentToken, {
        method: 'PATCH',
        body: {
          resolution: decision.resolution,
          adminNote: decision.adminNote.trim() || undefined,
          partialRefundUsd:
            decision.resolution === 'partial_refund'
              ? Number(decision.partialRefundUsd)
              : undefined,
        },
      });

      await loadDisputes(currentToken);

      setSuccess(
        decision.resolution === 'close_no_action'
          ? 'Litige clôturé sans action.'
          : decision.resolution === 'release_traveler_payment'
            ? 'Décision appliquée : payout créé au statut PAYABLE. Le versement reste à traiter.'
            : 'Décision appliquée : remboursement Stripe effectué.',
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Impossible de résoudre ce litige.'),
      );
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <AdminLayout
      title="Gestion des litiges"
      subtitle="Analysez, suivez et tranchez les litiges ouverts par les expéditeurs ou les voyageurs."
      requireAuth={false}
    >
      <section className="grid disputes-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Tous les dossiers</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Ouverts</p>
          <strong className="stat-value">{stats.open}</strong>
          <span className="stat-helper">En attente d’analyse</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">En analyse</p>
          <strong className="stat-value">{stats.review}</strong>
          <span className="stat-helper">Traitement admin</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Résolus</p>
          <strong className="stat-value">{stats.resolved}</strong>
          <span className="stat-helper">Décision financière appliquée</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Clôturés sans action</p>
          <strong className="stat-value">{stats.closed}</strong>
          <span className="stat-helper">Aucune action financière</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Litiges récents</h2>
            <p>Les litiges ouverts depuis l’espace client apparaissent ici.</p>
          </div>

          <div className="table-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => loadDisputes()}
              disabled={loading || Boolean(actionLoadingId)}
            >
              {loading ? 'Chargement...' : 'Rafraîchir'}
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des litiges...</p>
        ) : null}

        {!loading && disputes.length === 0 ? (
          <p className="table-message">Aucun litige pour le moment.</p>
        ) : null}

        {!loading && disputes.length > 0 ? (
          <div className="disputes-list">
            {disputes.map((dispute) => {
              const decision = getDecision(dispute.id);
              const closed = isClosed(dispute);
              const actionLoading = actionLoadingId === dispute.id;
              const deliveryConfirmed = Boolean(
                dispute.booking?.deliveryConfirmedAt,
              );

              return (
                <article className="dispute-card" key={dispute.id}>
                  <div className="dispute-card-header">
                    <div>
                      <div className="booking-badges">
                        <span
                          className={`badge ${getStatusBadgeClass(dispute.status)}`}
                        >
                          {getStatusLabel(dispute.status)}
                        </span>

                        <span className="badge badge-muted">
                          {getReasonLabel(dispute.reason)}
                        </span>
                      </div>

                      <h3>{getReasonLabel(dispute.reason)}</h3>

                      <p>{dispute.message || 'Aucun message fourni.'}</p>
                    </div>

                    <div className="dispute-meta">
                      <span>Ouvert le</span>
                      <strong>{formatDate(dispute.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="dispute-grid">
                    <div>
                      <span>Expéditeur</span>
                      <strong>{getPersonName(dispute.sender)}</strong>
                    </div>

                    <div>
                      <span>Voyageur</span>
                      <strong>{getPersonName(dispute.traveler)}</strong>
                    </div>

                    <div>
                      <span>Ouvert par</span>
                      <strong>{getPersonName(dispute.openedBy)}</strong>
                    </div>

                    <div>
                      <span>Réservation</span>
                      <strong>{getBookingStatusLabel(dispute.booking?.status)}</strong>
                    </div>
                  </div>

                  <div className="dispute-grid">
                    <div>
                      <span>Statut du paiement</span>
                      <strong>
                        {getPaymentStatusLabel(dispute.booking?.paymentStatus)}
                      </strong>
                    </div>

                    <div>
                      <span>Montant payé</span>
                      <strong>{formatMoney(dispute.booking?.priceUsd)}</strong>
                    </div>

                    <div>
                      <span>Part voyageur</span>
                      <strong>
                        {formatMoney(dispute.booking?.travelerPayoutUsd)}
                      </strong>
                    </div>

                    <div>
                      <span>Livraison confirmée</span>
                      <strong>
                        {deliveryConfirmed
                          ? formatDate(dispute.booking?.deliveryConfirmedAt)
                          : 'Non'}
                      </strong>
                    </div>
                  </div>

                  {dispute.evidenceUrls && dispute.evidenceUrls.length > 0 ? (
                    <div className="dispute-evidence-block">
                      <strong>Liens fournis par l’utilisateur</strong>

                      <p>
                        Non vérifiés par ColiTrip. À ouvrir avec prudence : ne
                        saisissez jamais vos identifiants sur ces pages.
                      </p>

                      <ul className="dispute-evidence-urls">
                        {dispute.evidenceUrls.map((url, index) => (
                          <li key={`${url}-${index}`}>{url}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {closed ? (
                    <div className="resolved-dispute-box">
                      <div>
                        <span>Décision</span>
                        <strong>{getResolutionLabel(dispute.resolution)}</strong>
                      </div>

                      <div>
                        <span>Remboursement partiel</span>
                        <strong>
                          {dispute.partialRefundUsd
                            ? formatMoney(dispute.partialRefundUsd)
                            : '—'}
                        </strong>
                      </div>

                      <div>
                        <span>Clôturé le</span>
                        <strong>{formatDate(dispute.resolvedAt)}</strong>
                      </div>

                      <div>
                        <span>Statut final</span>
                        <strong>{getStatusLabel(dispute.status)}</strong>
                      </div>

                      {dispute.adminNote ? <p>{dispute.adminNote}</p> : null}
                    </div>
                  ) : (
                    <div className="dispute-actions-panel">
                      {dispute.status === 'open' ? (
                        <button
                          type="button"
                          className="btn secondary"
                          disabled={actionLoading}
                          onClick={() => askMarkUnderReview(dispute)}
                        >
                          {actionLoading
                            ? 'Traitement...'
                            : 'Mettre en analyse'}
                        </button>
                      ) : null}

                      <div className="decision-grid">
                        <label>
                          Décision
                          <select
                            value={decision.resolution}
                            disabled={actionLoading}
                            onChange={(event) =>
                              updateDecision(
                                dispute.id,
                                'resolution',
                                event.target.value,
                              )
                            }
                          >
                            <option value="close_no_action">
                              Clôturer sans action
                            </option>
                            <option value="refund_sender">
                              Rembourser l’expéditeur
                            </option>
                            <option value="partial_refund">
                              Remboursement partiel
                            </option>
                            <option value="release_traveler_payment">
                              Rendre le paiement voyageur libérable
                            </option>
                          </select>
                        </label>

                        {decision.resolution === 'partial_refund' ? (
                          <label>
                            Montant remboursé (USD)
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={decision.partialRefundUsd}
                              disabled={actionLoading}
                              onChange={(event) =>
                                updateDecision(
                                  dispute.id,
                                  'partialRefundUsd',
                                  event.target.value,
                                )
                              }
                              placeholder="0.00"
                            />
                          </label>
                        ) : null}
                      </div>

                      <p className="decision-effect">
                        {getResolutionEffect(decision.resolution)}
                      </p>

                      {decision.resolution === 'release_traveler_payment' &&
                      !deliveryConfirmed ? (
                        <p className="decision-blocked">
                          Livraison non confirmée sur cette réservation : cette
                          décision sera refusée par le backend.
                        </p>
                      ) : null}

                      <label className="resolution-note">
                        Note admin
                        <textarea
                          value={decision.adminNote}
                          disabled={actionLoading}
                          onChange={(event) =>
                            updateDecision(
                              dispute.id,
                              'adminNote',
                              event.target.value,
                            )
                          }
                          placeholder="Expliquez la décision prise."
                        />
                      </label>

                      <button
                        type="button"
                        className="btn primary"
                        disabled={actionLoading}
                        onClick={() => askResolve(dispute)}
                      >
                        {actionLoading ? 'Traitement...' : 'Appliquer la décision'}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}
      </section>

      <AdminConfirmModal
        action={confirmAction}
        loading={Boolean(actionLoadingId)}
        onClose={() => setConfirmAction(null)}
      />
    </AdminLayout>
  );
}
