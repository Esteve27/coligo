'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatDate, formatMoney, getSavedToken } from '../../lib/api';

type TripItem = {
  id: string;
  travelerId?: string;
  departureCountry?: string;
  departureCity?: string;
  departureAirport?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  arrivalAirport?: string;
  departureDate?: string;
  arrivalDate?: string;
  availableWeightKg?: number | string;
  pricePerKgUsd?: number | string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeTripsResponse(response: unknown): TripItem[] {
  if (Array.isArray(response)) return response as TripItem[];

  if (
    typeof response === 'object' &&
    response !== null &&
    'trips' in response &&
    Array.isArray((response as { trips: unknown }).trips)
  ) {
    return (response as { trips: TripItem[] }).trips;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: TripItem[] }).data;
  }

  return [];
}

function statusLabel(status?: string) {
  const labels: Record<string, string> = {
    draft: 'Brouillon',
    available: 'Disponible',
    active: 'Actif',
    booked: 'Réservé',
    in_progress: 'En cours',
    completed: 'Terminé',
    cancelled: 'Annulé',
    disputed: 'Litige',
  };

  return labels[status ?? 'available'] ?? status ?? '—';
}

function statusClass(status?: string) {
  if (status === 'completed') return 'badge badge-success';
  if (status === 'cancelled' || status === 'disputed') return 'badge badge-danger';
  if (status === 'booked' || status === 'in_progress') return 'badge badge-traveler';
  if (status === 'available' || status === 'active') return 'badge badge-warning';
  return 'badge badge-muted';
}

export default function AdminTripsPage() {
  const [items, setItems] = useState<TripItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadTrips() {
    setLoading(true);
    setError('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error('Token administrateur introuvable. Retournez au tableau de bord et reconnectez-vous.');
      }

      const response = await fetchAdminJson<unknown>('/trips', token);
      setItems(normalizeTripsResponse(response));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger les trajets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTrips();
  }, []);

  const statusOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.status).filter(Boolean))) as string[];
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const searchable = [
        item.id,
        item.travelerId,
        item.departureCountry,
        item.departureCity,
        item.departureAirport,
        item.arrivalCountry,
        item.arrivalCity,
        item.arrivalAirport,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      available: items.filter((item) => item.status === 'available' || item.status === 'active').length,
      booked: items.filter((item) => item.status === 'booked').length,
      completed: items.filter((item) => item.status === 'completed').length,
    };
  }, [items]);

  return (
    <AdminLayout
      title="Trajets"
      subtitle="Vue opérationnelle des trajets voyageurs, disponibilités, itinéraires et statuts."
    >
      <section className="grid resource-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Trajets enregistrés</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Disponibles</p>
          <strong className="stat-value">{stats.available}</strong>
          <span className="stat-helper">Capacité ouverte</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Réservés</p>
          <strong className="stat-value">{stats.booked}</strong>
          <span className="stat-helper">Avec colis associé</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Terminés</p>
          <strong className="stat-value">{stats.completed}</strong>
          <span className="stat-helper">Trajets finalisés</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Trajets publiés</h2>
            <p>Recherche, statut, itinéraire et capacité disponible.</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un trajet, une ville, un pays..."
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">Tous les statuts</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
            <button type="button" className="btn secondary" onClick={loadTrips} disabled={loading}>
              {loading ? 'Chargement...' : 'Rafraîchir'}
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Trajet</th>
                <th>Route</th>
                <th>Départ</th>
                <th>Capacité</th>
                <th>Prix/kg</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <p className="table-message">
                      {loading ? 'Chargement des trajets...' : 'Aucun trajet trouvé.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.id}</strong>
                      <span className="muted-block">Voyageur : {item.travelerId ?? '—'}</span>
                    </td>
                    <td>
                      <span className="resource-route">
                        {item.departureCity ?? '—'}, {item.departureCountry ?? '—'} → {item.arrivalCity ?? '—'}, {item.arrivalCountry ?? '—'}
                      </span>
                      <span className="muted-block">
                        {item.departureAirport ?? '—'} → {item.arrivalAirport ?? '—'}
                      </span>
                    </td>
                    <td>{formatDate(item.departureDate)}</td>
                    <td>{item.availableWeightKg ?? '—'} kg</td>
                    <td>{formatMoney(item.pricePerKgUsd ?? 0)}</td>
                    <td>
                      <span className={statusClass(item.status)}>{statusLabel(item.status)}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}
