'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatDate, getSavedToken } from '../../lib/api';

type UserRole = 'sender' | 'traveler' | 'admin';

type User = {
  id: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  role: UserRole;
  country?: string;
  city?: string;
  trustScore?: number;
  trustLevel?: string;
  isEmailVerified?: boolean;
  isKycVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeUsersResponse(response: unknown): User[] {
  if (Array.isArray(response)) {
    return response as User[];
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'users' in response &&
    Array.isArray((response as { users: unknown }).users)
  ) {
    return (response as { users: User[] }).users;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: User[] }).data;
  }

  return [];
}

function roleLabel(role: UserRole) {
  if (role === 'admin') return 'Admin';
  if (role === 'traveler') return 'Voyageur';
  return 'Expéditeur';
}

function roleClass(role: UserRole) {
  if (role === 'admin') return 'badge badge-admin';
  if (role === 'traveler') return 'badge badge-traveler';
  return 'badge badge-sender';
}

function statusBadge(active?: boolean) {
  return active ? (
    <span className="badge badge-success">Vérifié</span>
  ) : (
    <span className="badge badge-muted">Non vérifié</span>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadUsers() {
    setLoading(true);
    setError('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error(
          'Token administrateur introuvable. Retournez au tableau de bord et reconnectez-vous.',
        );
      }

      const response = await fetchAdminJson<unknown>('/users', token);
      const normalizedUsers = normalizeUsersResponse(response);

      setUsers(normalizedUsers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
      const query = search.toLowerCase();

      const matchesSearch =
        !query ||
        fullName.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.id.toLowerCase().includes(query) ||
        user.country?.toLowerCase().includes(query) ||
        user.city?.toLowerCase().includes(query);

      const matchesRole = roleFilter === 'all' || user.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  const stats = useMemo(() => {
    return {
      total: users.length,
      admins: users.filter((user) => user.role === 'admin').length,
      senders: users.filter((user) => user.role === 'sender').length,
      travelers: users.filter((user) => user.role === 'traveler').length,
      kycVerified: users.filter((user) => user.isKycVerified).length,
    };
  }, [users]);

  return (
    <AdminLayout
      title="Utilisateurs"
      subtitle="Gérez les expéditeurs, les voyageurs et les administrateurs."
    >
      <section className="grid users-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Utilisateurs inscrits</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Admins</p>
          <strong className="stat-value">{stats.admins}</strong>
          <span className="stat-helper">Accès back-office</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Expéditeurs</p>
          <strong className="stat-value">{stats.senders}</strong>
          <span className="stat-helper">Créateurs de parcel</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Voyageurs</p>
          <strong className="stat-value">{stats.travelers}</strong>
          <span className="stat-helper">Transporteurs</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">KYC validés</p>
          <strong className="stat-value">{stats.kycVerified}</strong>
          <span className="stat-helper">Identités vérifiées</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Liste des utilisateurs</h2>
            <p>{filteredUsers.length} utilisateur(s) affiché(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un nom, un e-mail, un pays..."
            />

            <select
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(event.target.value as 'all' | UserRole)
              }
            >
              <option value="all">Tous les rôles</option>
              <option value="sender">Expéditeurs</option>
              <option value="traveler">Voyageurs</option>
              <option value="admin">Admins</option>
            </select>

            <button className="btn primary" onClick={loadUsers}>
              Rafraîchir
            </button>
          </div>
        </div>

        {loading ? (
          <p className="table-message">Chargement des utilisateurs...</p>
        ) : error ? (
          <p className="error">{error}</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Rôle</th>
                  <th>Localisation</th>
                  <th>KYC</th>
                  <th>Email</th>
                  <th>Trust</th>
                  <th>Création</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <p className="table-message">Aucun utilisateur trouvé.</p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const fullName =
                      `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
                      'Utilisateur';

                    return (
                      <tr key={user.id}>
                        <td>
                          <div className="user-cell">
                            <div className="avatar">
                              {fullName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <strong>{fullName}</strong>
                              <span>{user.id}</span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className={roleClass(user.role)}>
                            {roleLabel(user.role)}
                          </span>
                        </td>

                        <td>
                          <strong>{user.country ?? '—'}</strong>
                          <span className="muted-block">{user.city ?? '—'}</span>
                        </td>

                        <td>{statusBadge(user.isKycVerified)}</td>

                        <td>
                          <strong>{user.email}</strong>
                          <span className="muted-block">
                            {user.phone ?? 'Aucun téléphone'}
                          </span>
                        </td>

                        <td>
                          <strong>{user.trustScore ?? 0}</strong>
                          <span className="muted-block">
                            {user.trustLevel ?? 'standard'}
                          </span>
                        </td>

                        <td>{formatDate(user.createdAt)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}