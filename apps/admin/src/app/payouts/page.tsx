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

/** « pending » est le statut historique du traitement en cours (processing). */
type PayoutStatut = 'payable' | 'pending' | 'paid' | 'failed' | 'cancelled';

type PayoutMetadata = {
  source?: string;
  note?: string;
  failureReason?: string | null;
  stripeConnectEnabled?: boolean;
};

type Payout = {
  id: string;
  bookingId: string;
  travelerId: string;
  senderId: string;
  parcelId?: string;
  tripId?: string;
  amountUsd: number | string;
  currency: string;
  provider: string;
  providerTransferId?: string | null;
  status: PayoutStatut;
  metadata?: PayoutMetadata;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeReversementsResponse(response: unknown): Payout[] {
  if (Array.isArray(response)) {
    return response as Payout[];
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'payouts' in response &&
    Array.isArray((response as { payouts: unknown }).payouts)
  ) {
    return (response as { payouts: Payout[] }).payouts;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: Payout[] }).data;
  }

  return [];
}

/** « À traiter » n'est jamais « Payé » : aucun argent n'est parti. */
function statutLabel(statut: PayoutStatut) {
  const labels: Record<PayoutStatut, string> = {
    payable: 'À traiter',
    pending: 'En traitement',
    paid: 'Payé',
    failed: 'Échoué',
    cancelled: 'Annulé',
  };

  return labels[statut] ?? statut;
}

function statutClass(statut: PayoutStatut) {
  if (statut === 'paid') return 'badge badge-success';
  if (statut === 'pending') return 'badge badge-admin';
  if (statut === 'payable') return 'badge badge-warning';
  if (statut === 'failed') return 'badge badge-danger';

  return 'badge badge-muted';
}

function getSourceLabel(payout: Payout) {
  const source = payout.metadata?.source;

  if (source === 'dispute_release') return 'Résolution de litige';
  if (source === 'booking_release') return 'Livraison confirmée';
  if (source === 'admin_prepare') return 'Préparation admin';

  return source ?? '—';
}

function getApiErrorMessage(err: unknown, fallback: string) {
  if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
    return 'Accès administrateur requis.';
  }

  return err instanceof Error ? err.message : fallback;
}

export default function ReversementsPage() {
  const [items, setItems] = useState<Payout[]>([]);
  const [statutFilter, setStatutFilter] = useState<'all' | PayoutStatut>('all');
  const [search, setSearch] = useState('');
  const [transferIdByPayoutId, setTransferIdByPayoutId] = useState<
    Record<string, string>
  >({});
  const [failureReasonByPayoutId, setFailureReasonByPayoutId] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  async function loadReversements() {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error('Accès administrateur requis.');
      }

      const response = await fetchAdminJson<unknown>('/payouts', token);

      setItems(normalizeReversementsResponse(response));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Impossible de charger les versements.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReversements();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        !query ||
        item.bookingId.toLowerCase().includes(query) ||
        item.travelerId.toLowerCase().includes(query) ||
        (item.providerTransferId ?? '').toLowerCase().includes(query);

      const matchesStatut =
        statutFilter === 'all' || item.status === statutFilter;

      return matchesSearch && matchesStatut;
    });
  }, [items, search, statutFilter]);

  const stats = useMemo(() => {
    const payable = items.filter((item) => item.status === 'payable');
    const processing = items.filter((item) => item.status === 'pending');
    const paid = items.filter((item) => item.status === 'paid');
    const failed = items.filter((item) => item.status === 'failed');

    const sum = (list: Payout[]) =>
      list.reduce((total, item) => total + Number(item.amountUsd ?? 0), 0);

    return {
      total: items.length,
      payable: payable.length,
      processing: processing.length,
      paid: paid.length,
      failed: failed.length,
      totalPayableUsd: sum(payable) + sum(processing),
      totalPaidUsd: sum(paid),
    };
  }, [items]);

  async function runAction(
    payout: Payout,
    request: () => Promise<unknown>,
    successMessage: string,
  ) {
    setActionLoadingId(payout.id);
    setError('');
    setSuccess('');

    try {
      await request();
      await loadReversements();
      setSuccess(successMessage);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Impossible de mettre à jour ce versement.'));
    } finally {
      setActionLoadingId('');
    }
  }

  function askProcessing(payout: Payout) {
    if (actionLoadingId) return;

    setConfirmAction({
      title: 'Mettre le versement en traitement',
      message:
        'Le versement passe en traitement. Aucun transfert n’est déclenché par ColiTrip : le virement doit être exécuté hors plateforme.',
      details: `Réservation : ${payout.bookingId}\nMontant : ${formatMoney(
        payout.amountUsd,
      )}`,
      confirmLabel: 'Mettre en traitement',
      variant: 'warning',
      onConfirm: () =>
        runAction(
          payout,
          async () => {
            const token = getSavedToken();

            if (!token) throw new Error('Accès administrateur requis.');

            return fetchAdminJson(`/payouts/${payout.id}/processing`, token, {
              method: 'PATCH',
            });
          },
          'Versement mis en traitement.',
        ),
    });
  }

  function askMarkPaid(payout: Payout) {
    if (actionLoadingId) return;

    const providerTransferId = transferIdByPayoutId[payout.id]?.trim() ?? '';

    if (!providerTransferId) {
      setError(
        'Renseignez la référence du virement réellement exécuté avant de marquer ce versement payé.',
      );
      return;
    }

    setConfirmAction({
      title: 'Marquer le versement comme payé',
      message:
        'À confirmer uniquement si le virement a réellement été exécuté hors plateforme. ColiTrip n’effectue aucun transfert automatique.',
      details: `Réservation : ${payout.bookingId}\nMontant : ${formatMoney(
        payout.amountUsd,
      )}\nRéférence du virement : ${providerTransferId}`,
      confirmLabel: 'Confirmer le versement',
      variant: 'success',
      onConfirm: () =>
        runAction(
          payout,
          async () => {
            const token = getSavedToken();

            if (!token) throw new Error('Accès administrateur requis.');

            return fetchAdminJson(`/payouts/${payout.id}/mark-paid`, token, {
              method: 'PATCH',
              body: { providerTransferId },
            });
          },
          'Versement marqué comme payé.',
        ),
    });
  }

  function askMarkFailed(payout: Payout) {
    if (actionLoadingId) return;

    const reason = failureReasonByPayoutId[payout.id]?.trim() ?? '';

    setConfirmAction({
      title: 'Marquer le versement en échec',
      message:
        'Le voyageur sera notifié de l’échec du versement. Le montant reste dû.',
      details: `Réservation : ${payout.bookingId}\nMontant : ${formatMoney(
        payout.amountUsd,
      )}\nMotif : ${reason || 'Aucun motif'}`,
      confirmLabel: 'Marquer en échec',
      variant: 'danger',
      onConfirm: () =>
        runAction(
          payout,
          async () => {
            const token = getSavedToken();

            if (!token) throw new Error('Accès administrateur requis.');

            return fetchAdminJson(`/payouts/${payout.id}/failed`, token, {
              method: 'PATCH',
              body: reason ? { reason } : {},
            });
          },
          'Versement marqué en échec.',
        ),
    });
  }

  return (
    <AdminLayout
      title="Versements voyageurs"
      subtitle="Traitez les versements dus aux voyageurs. Les virements sont exécutés hors plateforme."
    >
      <section className="payout-connect-note">
        <strong>Stripe Connect n’est pas activé</strong>
        <p>
          ColiTrip ne transfère aucun fonds automatiquement. Un versement marqué
          « payé » signifie qu’un virement a été exécuté hors plateforme, puis
          constaté ici avec sa référence.
        </p>
      </section>

      <section className="grid finance-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Versements créés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">À traiter</p>
          <strong className="stat-value">{stats.payable}</strong>
          <span className="stat-helper">Aucun argent envoyé</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">En traitement</p>
          <strong className="stat-value">{stats.processing}</strong>
          <span className="stat-helper">Virement en cours</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Montant dû</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.totalPayableUsd)}
          </strong>
          <span className="stat-helper">À traiter + en traitement</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Montant versé</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.totalPaidUsd)}
          </strong>
          <span className="stat-helper">Virements confirmés</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Liste des versements</h2>
            <p>{filteredItems.length} versement(s) affiché(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une réservation, un voyageur, un virement..."
            />

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(event.target.value as 'all' | PayoutStatut)
              }
            >
              <option value="all">Tous les statuts</option>
              <option value="payable">À traiter</option>
              <option value="pending">En traitement</option>
              <option value="paid">Payés</option>
              <option value="failed">Échoués</option>
              <option value="cancelled">Annulés</option>
            </select>

            <button
              className="btn primary"
              onClick={loadReversements}
              disabled={loading || Boolean(actionLoadingId)}
            >
              Rafraîchir
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des versements...</p>
        ) : (
          <div className="finance-list">
            {filteredItems.length === 0 ? (
              <p className="table-message">Aucun versement trouvé.</p>
            ) : (
              filteredItems.map((item) => {
                const actionLoading = actionLoadingId === item.id;

                return (
                  <article className="finance-card" key={item.id}>
                    <div className="finance-card-header">
                      <div>
                        <span className={statutClass(item.status)}>
                          {statutLabel(item.status)}
                        </span>
                        <h3>{formatMoney(item.amountUsd)}</h3>
                        <p>Réservation : {item.bookingId}</p>
                      </div>

                      <div className="finance-meta">
                        <span>Créé le</span>
                        <strong>{formatDate(item.createdAt)}</strong>
                      </div>
                    </div>

                    <div className="finance-grid">
                      <div>
                        <span>Voyageur</span>
                        <strong>{item.travelerId}</strong>
                      </div>

                      <div>
                        <span>Expéditeur</span>
                        <strong>{item.senderId}</strong>
                      </div>

                      <div>
                        <span>Origine</span>
                        <strong>{getSourceLabel(item)}</strong>
                      </div>

                      <div>
                        <span>Dernière mise à jour</span>
                        <strong>{formatDate(item.updatedAt)}</strong>
                      </div>
                    </div>

                    <div className="finance-amount-grid">
                      <div>
                        <span>Montant voyageur</span>
                        <strong>{formatMoney(item.amountUsd)}</strong>
                      </div>

                      <div>
                        <span>Devise</span>
                        <strong>{item.currency}</strong>
                      </div>

                      <div>
                        <span>Mode de versement</span>
                        <strong>
                          {item.provider === 'stripe_connect'
                            ? 'Stripe Connect (non actif)'
                            : 'Manuel'}
                        </strong>
                      </div>

                      <div>
                        <span>Référence du virement</span>
                        <strong>{item.providerTransferId ?? '—'}</strong>
                      </div>
                    </div>

                    {item.status === 'failed' && item.metadata?.failureReason ? (
                      <div className="payout-failure-box">
                        <strong>Motif de l’échec</strong>
                        <p>{item.metadata.failureReason}</p>
                      </div>
                    ) : null}

                    {item.status === 'payable' ? (
                      <div className="finance-actions">
                        <button
                          className="btn primary"
                          onClick={() => askProcessing(item)}
                          disabled={actionLoading}
                        >
                          {actionLoading ? 'Traitement...' : 'Mettre en traitement'}
                        </button>

                        <button
                          className="btn danger"
                          onClick={() => askMarkFailed(item)}
                          disabled={actionLoading}
                        >
                          Marquer en échec
                        </button>
                      </div>
                    ) : null}

                    {item.status === 'pending' ? (
                      <div className="finance-actions payout-processing-actions">
                        <input
                          value={transferIdByPayoutId[item.id] ?? ''}
                          onChange={(event) =>
                            setTransferIdByPayoutId((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          placeholder="Référence du virement exécuté..."
                          disabled={actionLoading}
                        />

                        <button
                          className="btn primary"
                          onClick={() => askMarkPaid(item)}
                          disabled={actionLoading}
                        >
                          {actionLoading ? 'Traitement...' : 'Marquer comme payé'}
                        </button>

                        <input
                          value={failureReasonByPayoutId[item.id] ?? ''}
                          onChange={(event) =>
                            setFailureReasonByPayoutId((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          placeholder="Motif d’échec (optionnel)..."
                          disabled={actionLoading}
                        />

                        <button
                          className="btn danger"
                          onClick={() => askMarkFailed(item)}
                          disabled={actionLoading}
                        >
                          Marquer en échec
                        </button>
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>
        )}
      </section>

      <AdminConfirmModal
        action={confirmAction}
        loading={Boolean(actionLoadingId)}
        onClose={() => setConfirmAction(null)}
      />
    </AdminLayout>
  );
}
