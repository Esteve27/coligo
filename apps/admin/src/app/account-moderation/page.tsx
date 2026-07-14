'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import {
  fetchAdminJson,
  formatDate,
  getSavedToken,
} from '../../lib/api';

type CompteStatut =
  | 'active'
  | 'watchlist'
  | 'restricted'
  | 'suspended'
  | 'banned'
  | string;

type UserItem = {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  role?: string;
  country?: string;
  city?: string;
  trustScore?: number;
  trustLevel?: string;
  accountStatut?: CompteStatut;
  accountRestreindreionReason?: string;
  accountModerationNote?: string;
  accountModeratedById?: string;
  accountModeratedAt?: string;
  restrictedUntil?: string;
  isEmailVerified?: boolean;
  isKycVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type ModerationState = Record<
  string,
  {
    statut: CompteStatut;
    reason: string;
    adminNote: string;
    restrictedUntil: string;
  }
>;

type ModerationInput = ModerationState[string];

const ACCOUNT_STATUSES = [
  {
    value: 'active',
    label: 'Actif',
  },
  {
    value: 'watchlist',
    label: 'Sous surveillance',
  },
  {
    value: 'restricted',
    label: 'Restreint',
  },
  {
    value: 'suspended',
    label: 'Suspendu',
  },
  {
    value: 'banned',
    label: 'Banni',
  },
];

function getUserName(user: UserItem) {
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  return fullName || user.email || 'Utilisateur';
}

function getRoleLabel(role?: string) {
  const labels: Record<string, string> = {
    sender: 'Expéditeur',
    traveler: 'Voyageur',
    destinataire: 'Destinataire',
    admin: 'Admin',
  };

  return labels[role ?? ''] ?? role ?? 'Utilisateur';
}

function getTrustLevelLabel(level?: string) {
  const labels: Record<string, string> = {
    bronze: 'Bronze',
    silver: 'Argent',
    gold: 'Or',
    platinum: 'Platine',
    diamond: 'Diamant',
  };

  return labels[level ?? 'bronze'] ?? level ?? 'Bronze';
}

function getCompteStatutLabel(statut?: string) {
  const labels: Record<string, string> = {
    active: 'Actif',
    watchlist: 'Sous surveillance',
    restricted: 'Restreint',
    suspended: 'Suspendu',
    banned: 'Banni',
  };

  return labels[statut ?? 'active'] ?? statut ?? 'Actif';
}

function getCompteStatutClass(statut?: string) {
  const value = statut ?? 'active';

  if (value === 'active') return 'account-statut-badge active';
  if (value === 'watchlist') return 'account-statut-badge watchlist';
  if (value === 'restricted') return 'account-statut-badge restricted';
  if (value === 'suspended') return 'account-statut-badge suspended';
  if (value === 'banned') return 'account-statut-badge banned';

  return 'account-statut-badge muted';
}

function getDefaultReason(statut: string) {
  const reasons: Record<string, string> = {
    active: '',
    watchlist: 'Compte placé sous surveillance.',
    restricted: 'Compte restreint après activité suspecte.',
    suspended: 'Compte suspendu temporairement par la modération.',
    banned: 'Compte banni pour violation des règles ColiGo.',
  };

  return reasons[statut] ?? '';
}

function needsRestreindreionDate(statut: string) {
  return statut === 'restricted' || statut === 'suspended';
}

function toDatetimeLocal(value?: string) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  const localDate = new Date(date.getTime() - offsetMs);

  return localDate.toISOString().slice(0, 16);
}

function fromDatetimeLocal(value?: string) {
  if (!value) return undefined;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return undefined;

  return date.toISOString();
}

function userMatchesFocusedId(user: UserItem, focusedUserId: string) {
  if (!focusedUserId) return false;

  return user.id === focusedUserId;
}

function CompteModerationContent() {
  const searchParams = useSearchParams();
  const focusedUserId = searchParams.get('userId') ?? '';

  const [token, setToken] = useState('');
  const [users, setUsers] = useState<UserItem[]>([]);
  const [moderationState, setModerationState] = useState<ModerationState>({});
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [focusedUser, setFocusedUser] = useState<UserItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  const stats = useMemo(() => {
    return {
      total: users.length,
      active: users.filter((user) => (user.accountStatut ?? 'active') === 'active')
        .length,
      watchlist: users.filter((user) => user.accountStatut === 'watchlist')
        .length,
      restricted: users.filter((user) => user.accountStatut === 'restricted')
        .length,
      suspended: users.filter((user) => user.accountStatut === 'suspended')
        .length,
      banned: users.filter((user) => user.accountStatut === 'banned').length,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const accountStatut = user.accountStatut ?? 'active';

      const matchesStatut =
        statutFilter === 'all' || accountStatut === statutFilter;

      const matchesRole = roleFilter === 'all' || user.role === roleFilter;

      const searchable = [
        user.firstName,
        user.lastName,
        user.email,
        user.phone,
        user.country,
        user.city,
        user.id,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);

      return matchesStatut && matchesRole && matchesSearch;
    });
  }, [users, search, statutFilter, roleFilter]);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);

    if (savedToken) {
      loadUsers(savedToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedUserId]);

  function getModerationInput(user: UserItem) {
    return (
      moderationState[user.id] ?? {
        statut: user.accountStatut ?? 'active',
        reason: user.accountRestreindreionReason ?? '',
        adminNote: user.accountModerationNote ?? '',
        restrictedUntil: toDatetimeLocal(user.restrictedUntil),
      }
    );
  }

  function updateModerationInput(
    user: UserItem,
    key: 'statut' | 'reason' | 'adminNote' | 'restrictedUntil',
    value: string,
  ) {
    const current = getModerationInput(user);

    setModerationState((state) => ({
      ...state,
      [user.id]: {
        ...current,
        [key]: value,
        ...(key === 'statut'
          ? {
              reason: current.reason || getDefaultReason(value),
              restrictedUntil: needsRestreindreionDate(value)
                ? current.restrictedUntil
                : '',
            }
          : {}),
      },
    }));
  }

  function focusUserFromUrl(loadedUsers: UserItem[]) {
    if (!focusedUserId) {
      setFocusedUser(null);
      return;
    }

    const selectedUser = loadedUsers.find((user) =>
      userMatchesFocusedId(user, focusedUserId),
    );

    if (!selectedUser) {
      setFocusedUser(null);
      setSearch(focusedUserId);
      setStatutFilter('all');
      setRoleFilter('all');
      setError(
        `Aucun utilisateur ne correspond à l’ID reçu depuis le centre de risques : ${focusedUserId}`,
      );
      return;
    }

    setFocusedUser(selectedUser);
    setSearch(selectedUser.email || selectedUser.id);
    setStatutFilter('all');
    setRoleFilter('all');
    setSuccess(`Compte ciblé chargé : ${getUserName(selectedUser)}.`);
  }

  async function loadUsers(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken.trim()) {
      setError('Token admin manquant.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const data = await fetchAdminJson<UserItem[]>('/users', currentToken);

      const loadedUsers = Array.isArray(data) ? data : [];

      setUsers(loadedUsers);

      const nextState: ModerationState = {};

      loadedUsers.forEach((user) => {
        nextState[user.id] = {
          statut: user.accountStatut ?? 'active',
          reason: user.accountRestreindreionReason ?? '',
          adminNote: user.accountModerationNote ?? '',
          restrictedUntil: toDatetimeLocal(user.restrictedUntil),
        };
      });

      setModerationState(nextState);
      focusUserFromUrl(loadedUsers);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les utilisateurs.',
      );
    } finally {
      setLoading(false);
    }
  }

  function moderateUser(user: UserItem) {
    const input = getModerationInput(user);

    setConfirmAction({
      title: 'Confirmer la modération du compte',
      message: `Le compte "${getUserName(user)}" passera au statut "${getCompteStatutLabel(input.statut)}".`,
      details: `Utilisateur : ${user.email || user.id}
Motif : ${input.reason.trim() || 'Aucun motif indiqué'}
Note admin : ${input.adminNote.trim() || 'Aucune note'}`,
      confirmLabel: 'Appliquer le statut',
      variant:
        input.statut === 'banned' || input.statut === 'suspended'
          ? 'danger'
          : input.statut === 'restricted' || input.statut === 'watchlist'
            ? 'warning'
            : 'default',
      onConfirm: () => performModerateUser(user, input),
    });
  }

  async function performModerateUser(user: UserItem, input: ModerationInput) {
    setActionLoadingId(user.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(`/users/${user.id}/moderation`, token, {
        method: 'PATCH',
        body: {
          statut: input.statut,
          reason: input.reason.trim() || undefined,
          adminNote: input.adminNote.trim() || undefined,
          restrictedUntil: fromDatetimeLocal(input.restrictedUntil),
        },
      });

      setSuccess(`Statut du compte ${getUserName(user)} mis à jour.`);

      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le statut du compte.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  function clearFocusedUser() {
    setFocusedUser(null);
    setSearch('');
    setStatutFilter('all');
    setRoleFilter('all');

    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/account-moderation');
    }
  }

  return (
    <AdminLayout
      title="Modération des comptes"
      subtitle="Surveillez, restreignez, suspendez ou bannissez les comptes selon les risques détectés."
      requireAuth={false}
    >
      <section className="grid account-moderation-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Utilisateurs</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Tous les comptes</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Actifs</p>
          <strong className="stat-value">{stats.active}</strong>
          <span className="stat-helper">Comptes opérationnels</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Sous surveillance</p>
          <strong className="stat-value">{stats.watchlist}</strong>
          <span className="stat-helper">Comptes à suivre</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Restreints</p>
          <strong className="stat-value">{stats.restricted}</strong>
          <span className="stat-helper">Actions limitées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Suspendus</p>
          <strong className="stat-value">{stats.suspended}</strong>
          <span className="stat-helper">Comptes bloqués</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Bannis</p>
          <strong className="stat-value">{stats.banned}</strong>
          <span className="stat-helper">Accès interdit</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Comptes utilisateurs</h2>
            <p>
              Cette page prépare la future modération IA : les comptes détectés
              comme risqués pourront être placés sous surveillance ou restreints.
            </p>
          </div>

          <button
            type="button"
            className="btn secondary"
            disabled={loading}
            onClick={() => loadUsers()}
          >
            {loading ? 'Chargement...' : 'Rafraîchir'}
          </button>
        </div>

        {focusedUser ? (
          <div className="account-moderation-focus-banner">
            <div>
              <span>Compte ciblé depuis le centre de risques</span>
              <strong>
                {getUserName(focusedUser)} · {focusedUser.email ?? focusedUser.id}
              </strong>
            </div>

            <button type="button" className="btn secondary" onClick={clearFocusedUser}>
              Voir tous les comptes
            </button>
          </div>
        ) : null}

        <div className="account-moderation-filters">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setFocusedUser(null);
            }}
            placeholder="Rechercher un nom, un e-mail, un pays, une ville ou un ID..."
          />

          <select
            value={statutFilter}
            onChange={(event) => {
              setStatutFilter(event.target.value);
              setFocusedUser(null);
            }}
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actif</option>
            <option value="watchlist">Sous surveillance</option>
            <option value="restricted">Restreint</option>
            <option value="suspended">Suspendu</option>
            <option value="banned">Banni</option>
          </select>

          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setFocusedUser(null);
            }}
          >
            <option value="all">Tous les rôles</option>
            <option value="sender">Expéditeurs</option>
            <option value="traveler">Voyageurs</option>
            <option value="destinataire">Destinataires</option>
            <option value="admin">Admins</option>
          </select>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des utilisateurs...</p>
        ) : null}

        {!loading && filteredUsers.length === 0 ? (
          <p className="table-message">Aucun utilisateur trouvé.</p>
        ) : null}

        {!loading && filteredUsers.length > 0 ? (
          <div className="account-moderation-list">
            {filteredUsers.map((user) => {
              const input = getModerationInput(user);
              const actionLoading = actionLoadingId === user.id;
              const statutChanged =
                input.statut !== (user.accountStatut ?? 'active') ||
                input.reason !== (user.accountRestreindreionReason ?? '') ||
                input.adminNote !== (user.accountModerationNote ?? '') ||
                input.restrictedUntil !== toDatetimeLocal(user.restrictedUntil);

              const isFocused = focusedUserId === user.id;

              return (
                <article
                  className={
                    isFocused
                      ? 'account-moderation-card account-moderation-card-focused'
                      : 'account-moderation-card'
                  }
                  key={user.id}
                >
                  <div className="account-moderation-header">
                    <div>
                      <span className={getCompteStatutClass(user.accountStatut)}>
                        {getCompteStatutLabel(user.accountStatut)}
                      </span>

                      <h3>{getUserName(user)}</h3>

                      <p>{user.email ?? 'Email non disponible'}</p>
                    </div>

                    <div className="account-moderation-score">
                      <span>Confiance</span>
                      <strong>{user.trustScore ?? 50}/100</strong>
                      <em>{getTrustLevelLabel(user.trustLevel)}</em>
                    </div>
                  </div>

                  <div className="account-moderation-grid">
                    <div>
                      <span>Rôle</span>
                      <strong>{getRoleLabel(user.role)}</strong>
                    </div>

                    <div>
                      <span>Localisation</span>
                      <strong>
                        {user.city ?? '—'} · {user.country ?? '—'}
                      </strong>
                    </div>

                    <div>
                      <span>KYC</span>
                      <strong>
                        {user.isKycVerified ? 'Vérifié' : 'Non vérifié'}
                      </strong>
                    </div>

                    <div>
                      <span>Créé le</span>
                      <strong>{formatDate(user.createdAt)}</strong>
                    </div>
                  </div>

                  {user.accountRestreindreionReason ||
                  user.accountModerationNote ||
                  user.accountModeratedAt ? (
                    <div className="account-moderation-current-note">
                      <div>
                        <span>Raison actuelle</span>
                        <strong>
                          {user.accountRestreindreionReason ?? 'Aucune raison'}
                        </strong>
                      </div>

                      <div>
                        <span>Note admin actuelle</span>
                        <p>
                          {user.accountModerationNote ??
                            'Aucune note enregistrée.'}
                        </p>
                      </div>

                      <div>
                        <span>Dernière modération</span>
                        <strong>{formatDate(user.accountModeratedAt)}</strong>
                      </div>
                    </div>
                  ) : null}

                  <div className="account-moderation-form">
                    <label>
                      Statut du compte
                      <select
                        value={input.statut}
                        onChange={(event) =>
                          updateModerationInput(
                            user,
                            'statut',
                            event.target.value,
                          )
                        }
                      >
                        {ACCOUNT_STATUSES.map((statut) => (
                          <option value={statut.value} key={statut.value}>
                            {statut.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Fin restriction / suspension
                      <input
                        type="datetime-local"
                        value={input.restrictedUntil}
                        onChange={(event) =>
                          updateModerationInput(
                            user,
                            'restrictedUntil',
                            event.target.value,
                          )
                        }
                        disabled={!needsRestreindreionDate(input.statut)}
                      />
                    </label>

                    <label className="full">
                      Raison
                      <input
                        value={input.reason}
                        onChange={(event) =>
                          updateModerationInput(
                            user,
                            'reason',
                            event.target.value,
                          )
                        }
                        placeholder="Raison visible / traçable de la restriction..."
                      />
                    </label>

                    <label className="full">
                      Note admin
                      <textarea
                        value={input.adminNote}
                        onChange={(event) =>
                          updateModerationInput(
                            user,
                            'adminNote',
                            event.target.value,
                          )
                        }
                        placeholder="Note interne pour l’équipe ColiGo..."
                      />
                    </label>
                  </div>

                  <div className="account-moderation-actions">
                    <button
                      type="button"
                      className="btn primary"
                      disabled={actionLoading || !statutChanged}
                      onClick={() => moderateUser(user)}
                    >
                      {actionLoading ? 'Mise à jour...' : 'Appliquer'}
                    </button>
                  </div>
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

/**
 * useSearchParams() n'est résolu qu'au client : la frontière Suspense permet à
 * Next.js de prérendre la page sans attendre les query params.
 */
export default function CompteModerationPage() {
  return (
    <Suspense
      fallback={
        <AdminLayout
          title="Modération des comptes"
          subtitle="Surveillez, restreignez, suspendez ou bannissez les comptes selon les risques détectés."
          requireAuth={false}
        >
          <p className="table-message">
            Chargement de la modération des comptes...
          </p>
        </AdminLayout>
      }
    >
      <CompteModerationContent />
    </Suspense>
  );
}