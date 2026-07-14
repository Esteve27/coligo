'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import {
  fetchAdminJson,
  formatDate,
  formatMoney,
  getSavedToken,
} from '../../lib/api';

type RéservationStatut =
  | 'pending'
  | 'accepted'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | 'disputed';

type RéservationPaiementStatut =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'released'
  | 'failed'
  | 'refunded';

type Réservation = {
  id: string;
  matchId?: string;
  tripId: string;
  parcelId: string;
  senderId: string;
  travelerId: string;
  platformFixedFeeUsd?: number | string;
  weightFeeUsd?: number | string;
  platformCommissionUsd?: number | string;
  priceUsd: number | string;
  platformFeeUsd: number | string;
  travelerPayoutUsd: number | string;
  status: RéservationStatut;
  paymentStatus: RéservationPaiementStatut;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeRéservationsResponse(response: unknown): Réservation[] {
  if (Array.isArray(response)) {
    return response as Réservation[];
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'bookings' in response &&
    Array.isArray((response as { bookings: unknown }).bookings)
  ) {
    return (response as { bookings: Réservation[] }).bookings;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: Réservation[] }).data;
  }

  return [];
}

function statutLabel(statut: RéservationStatut) {
  const labels: Record<RéservationStatut, string> = {
    pending: 'En attente',
    accepted: 'Accepté',
    picked_up: 'Récupéré',
    in_transit: 'En transit',
    delivered: 'Livré',
    cancelled: 'Annulée',
    disputed: 'Litige',
  };

  return labels[statut] ?? statut;
}

function statutClass(statut: RéservationStatut) {
  if (statut === 'delivered') return 'badge badge-success';
  if (statut === 'pending') return 'badge badge-warning';
  if (statut === 'accepted') return 'badge badge-admin';
  if (statut === 'picked_up') return 'badge badge-traveler';
  if (statut === 'in_transit') return 'badge badge-traveler';
  if (statut === 'disputed') return 'badge badge-danger';
  return 'badge badge-muted';
}

function paymentStatutLabel(statut: RéservationPaiementStatut) {
  const labels: Record<RéservationPaiementStatut, string> = {
    unpaid: 'Non payé',
    pending: 'En attente',
    paid: 'Payé',
    released: 'Libéré',
    failed: 'Échoué',
    refunded: 'Remboursé',
  };

  return labels[statut] ?? statut;
}

function paymentStatutClass(statut: RéservationPaiementStatut) {
  if (statut === 'paid') return 'badge badge-success';
  if (statut === 'released') return 'badge badge-success';
  if (statut === 'pending') return 'badge badge-warning';
  if (statut === 'failed') return 'badge badge-danger';
  if (statut === 'refunded') return 'badge badge-muted';
  return 'badge badge-muted';
}

const statutOptions: RéservationStatut[] = [
  'pending',
  'accepted',
  'picked_up',
  'in_transit',
  'delivered',
  'cancelled',
  'disputed',
];

export default function RéservationsPage() {
  const [items, setItems] = useState<Réservation[]>([]);
  const [statutFilter, setStatutFilter] = useState<'all' | RéservationStatut>('all');
  const [paymentFilter, setPaiementFilter] = useState<
    'all' | RéservationPaiementStatut
  >('all');
  const [search, setSearch] = useState('');
  const [nextStatutByRéservationId, setNextStatutByRéservationId] = useState<
    Record<string, RéservationStatut>
  >({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  async function loadRéservations() {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error(
          'Token administrateur introuvable. Retournez au tableau de bord et reconnectez-vous.',
        );
      }

      const response = await fetchAdminJson<unknown>('/bookings', token);
      const normalized = normalizeRéservationsResponse(response);

      setItems(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRéservations();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = search.toLowerCase();

      const matchesSearch =
        !query ||
        item.id.toLowerCase().includes(query) ||
        item.senderId.toLowerCase().includes(query) ||
        item.travelerId.toLowerCase().includes(query) ||
        item.parcelId.toLowerCase().includes(query) ||
        item.tripId.toLowerCase().includes(query) ||
        item.matchId?.toLowerCase().includes(query);

      const matchesStatut =
        statutFilter === 'all' || item.status === statutFilter;

      const matchesPaiement =
        paymentFilter === 'all' || item.paymentStatus === paymentFilter;

      return matchesSearch && matchesStatut && matchesPaiement;
    });
  }, [items, search, statutFilter, paymentFilter]);

  const stats = useMemo(() => {
    const delivered = items.filter((item) => item.status === 'delivered');
    const pending = items.filter((item) => item.status === 'pending');
    const disputed = items.filter((item) => item.status === 'disputed');
    const paid = items.filter((item) => item.paymentStatus === 'paid');

    const totalRevenue = paid.reduce(
      (sum, item) => sum + Number(item.priceUsd ?? 0),
      0,
    );

    const platformFees = paid.reduce(
      (sum, item) => sum + Number(item.platformFeeUsd ?? 0),
      0,
    );

    return {
      total: items.length,
      delivered: delivered.length,
      pending: pending.length,
      disputed: disputed.length,
      paid: paid.length,
      totalRevenue,
      platformFees,
    };
  }, [items]);

  function getSelectedStatut(booking: Réservation) {
    return nextStatutByRéservationId[booking.id] ?? booking.status;
  }

  function updateRéservationStatut(booking: Réservation) {
    const nextStatut = getSelectedStatut(booking);

    if (nextStatut === booking.status) {
      setError('Choisissez un statut différent avant de mettre à jour.');
      return;
    }

    setConfirmAction({
      title: 'Confirmer la mise à jour de la réservation',
      message: `La réservation passera de "${statutLabel(booking.status)}" à "${statutLabel(nextStatut)}".`,
      details: `Réservation : ${booking.id}
Expéditeur : ${booking.senderId}
Voyageur : ${booking.travelerId}`,
      confirmLabel: 'Mettre à jour',
      variant: nextStatut === 'cancelled' || nextStatut === 'disputed' ? 'warning' : 'default',
      onConfirm: () => performRéservationStatutUpdate(booking, nextStatut),
    });
  }

  async function performRéservationStatutUpdate(
    booking: Réservation,
    nextStatut: RéservationStatut,
  ) {
    setActionLoadingId(booking.id);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      await fetchAdminJson(`/bookings/${booking.id}`, token, {
        method: 'PATCH',
        body: {
          status: nextStatut,
        },
      });

      setSuccess('Statut de réservation mis à jour avec succès.');
      await loadRéservations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <AdminLayout
      title="Réservations"
      subtitle="Suivi des réservations, des paiements et des statuts de livraison."
    >
      <section className="grid bookings-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Réservations créées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Livrées</p>
          <strong className="stat-value">{stats.delivered}</strong>
          <span className="stat-helper">Livraisons terminées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">En attente</p>
          <strong className="stat-value">{stats.pending}</strong>
          <span className="stat-helper">À accepter</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Payés</p>
          <strong className="stat-value">{stats.paid}</strong>
          <span className="stat-helper">Paiements confirmés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Litiges</p>
          <strong className="stat-value">{stats.disputed}</strong>
          <span className="stat-helper">Réservations contestées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Revenus bruts</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.totalRevenue)}
          </strong>
          <span className="stat-helper">Réservations payées</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Liste des réservations</h2>
            <p>{filteredItems.length} réservation(s) affichée(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une réservation, un expéditeur, un voyageur..."
            />

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(event.target.value as 'all' | RéservationStatut)
              }
            >
              <option value="all">Tous les statuts</option>
              {statutOptions.map((statut) => (
                <option key={statut} value={statut}>
                  {statutLabel(statut)}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(event) =>
                setPaiementFilter(
                  event.target.value as 'all' | RéservationPaiementStatut,
                )
              }
            >
              <option value="all">Tous les paiements</option>
              <option value="unpaid">Non payés</option>
              <option value="pending">Paiement en attente</option>
              <option value="paid">Payés</option>
              <option value="failed">Échoués</option>
              <option value="refunded">Remboursés</option>
            </select>

            <button className="btn primary" onClick={loadRéservations}>
              Rafraîchir
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des réservations...</p>
        ) : (
          <div className="bookings-list">
            {filteredItems.length === 0 ? (
              <p className="table-message">Aucune réservation trouvée.</p>
            ) : (
              filteredItems.map((item) => (
                <article className="booking-card" key={item.id}>
                  <div className="booking-card-header">
                    <div>
                      <div className="booking-badges">
                        <span className={statutClass(item.status)}>
                          {statutLabel(item.status)}
                        </span>

                        <span className={paymentStatutClass(item.paymentStatus)}>
                          {paymentStatutLabel(item.paymentStatus)}
                        </span>
                      </div>

                      <h3>{formatMoney(item.priceUsd)}</h3>
                      <p>Réservation : {item.id}</p>
                    </div>

                    <div className="booking-meta">
                      <span>Créée le</span>
                      <strong>{formatDate(item.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="booking-grid">
                    <div>
                      <span>Expéditeur</span>
                      <strong>{item.senderId}</strong>
                    </div>

                    <div>
                      <span>Voyageur</span>
                      <strong>{item.travelerId}</strong>
                    </div>

                    <div>
                      <span>Colis</span>
                      <strong>{item.parcelId}</strong>
                    </div>

                    <div>
                      <span>Trajet</span>
                      <strong>{item.tripId}</strong>
                    </div>
                  </div>

                  <div className="booking-amount-grid">
                    <div>
                      <span>Prix total</span>
                      <strong>{formatMoney(item.priceUsd)}</strong>
                    </div>

                    <div>
                      <span>Frais plateforme</span>
                      <strong>{formatMoney(item.platformFeeUsd)}</strong>
                    </div>

                    <div>
                      <span>Gain voyageur</span>
                      <strong>{formatMoney(item.travelerPayoutUsd)}</strong>
                    </div>

                    <div>
                      <span>Commission</span>
                      <strong>{formatMoney(item.platformCommissionUsd ?? 0)}</strong>
                    </div>
                  </div>

                  <div className="booking-actions">
                    <select
                      value={getSelectedStatut(item)}
                      onChange={(event) =>
                        setNextStatutByRéservationId((current) => ({
                          ...current,
                          [item.id]: event.target.value as RéservationStatut,
                        }))
                      }
                    >
                      {statutOptions.map((statut) => (
                        <option key={statut} value={statut}>
                          {statutLabel(statut)}
                        </option>
                      ))}
                    </select>

                    <button
                      className="btn primary"
                      onClick={() => updateRéservationStatut(item)}
                      disabled={actionLoadingId === item.id}
                    >
                      {actionLoadingId === item.id
                        ? 'Mise à jour...'
                        : 'Mettre à jour le statut'}
                    </button>
                  </div>
                </article>
              ))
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