'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import {
  AdminApiError,
  fetchAdminFile,
  fetchAdminJson,
  formatDate,
  getSavedToken,
} from '../../lib/api';

type KycStatus =
  | 'pending'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected';

type KycVerification = {
  id: string;
  userId: string;
  documentType: string;
  documentNumber?: string | null;
  documentCountry?: string | null;
  documentExpirationDate?: string | null;
  documentFrontFileId?: string | null;
  documentBackFileId?: string | null;
  selfieWithDocumentFileId?: string | null;
  status: KycStatus;
  rejectionReason?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

type AdminUser = {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
};

type KycDocumentSlot = {
  key: 'front' | 'back' | 'selfie';
  label: string;
  fileId: string;
};

/** Le backend exige un motif d'au moins 10 caractères pour un rejet. */
const REJECTION_REASON_MIN_LENGTH = 10;

/** Durée de vie de l'object URL : assez longue pour l'ouverture, puis révoquée. */
const OBJECT_URL_TTL_MS = 60_000;

const REVIEWABLE_STATUSES: KycStatus[] = [
  'pending',
  'submitted',
  'under_review',
];

function normalizeList<T>(response: unknown, keys: string[]): T[] {
  if (Array.isArray(response)) {
    return response as T[];
  }

  if (typeof response !== 'object' || response === null) {
    return [];
  }

  for (const key of keys) {
    const value = (response as Record<string, unknown>)[key];

    if (Array.isArray(value)) {
      return value as T[];
    }
  }

  return [];
}

function statusLabel(status: KycStatus) {
  if (status === 'approved') return 'Vérifié';
  if (status === 'rejected') return 'Refusé';
  if (status === 'under_review') return 'En cours d’examen';
  return 'En attente';
}

function statusClass(status: KycStatus) {
  if (status === 'approved') return 'badge badge-success';
  if (status === 'rejected') return 'badge badge-danger';
  return 'badge badge-warning';
}

function documentTypeLabel(type: string) {
  const labels: Record<string, string> = {
    passport: 'Passeport',
    national_id: 'Carte nationale d’identité',
    driver_license: 'Permis de conduire',
    residence_permit: 'Titre de séjour',
  };

  return labels[type] ?? type;
}

function formatDay(value?: string | null) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(date);
}

function isReviewable(status: KycStatus) {
  return REVIEWABLE_STATUSES.includes(status);
}

function getUserLabel(user?: AdminUser) {
  if (!user) return 'Utilisateur inconnu';

  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  return fullName || user.email || 'Utilisateur inconnu';
}

/** Les fileId restent internes : seuls le libellé et la disponibilité sont exposés. */
function getDocumentSlots(item: KycVerification): KycDocumentSlot[] {
  const slots: KycDocumentSlot[] = [];

  if (item.documentFrontFileId) {
    slots.push({
      key: 'front',
      label: 'Recto',
      fileId: item.documentFrontFileId,
    });
  }

  if (item.documentBackFileId) {
    slots.push({
      key: 'back',
      label: 'Verso',
      fileId: item.documentBackFileId,
    });
  }

  if (item.selfieWithDocumentFileId) {
    slots.push({
      key: 'selfie',
      label: 'Photo avec pièce',
      fileId: item.selfieWithDocumentFileId,
    });
  }

  return slots;
}

function getFileExtension(mimeType: string) {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'application/pdf') return 'pdf';

  return 'bin';
}

function getApiErrorMessage(err: unknown, fallback: string) {
  if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
    return 'Accès administrateur requis.';
  }

  return err instanceof Error ? err.message : fallback;
}

export default function KycPage() {
  const [items, setItems] = useState<KycVerification[]>([]);
  const [usersById, setUsersById] = useState<Record<string, AdminUser>>({});
  const [selectedId, setSelectedId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | KycStatus>('all');
  const [search, setSearch] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [documentBusyKey, setDocumentBusyKey] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  async function loadKyc() {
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

      const response = await fetchAdminJson<unknown>('/kyc', token);
      const normalized = normalizeList<KycVerification>(response, [
        'kyc',
        'verifications',
        'data',
      ]);

      setItems(normalized);

      // Le dossier ne porte que userId : on résout nom/email via la liste admin.
      try {
        const usersResponse = await fetchAdminJson<unknown>('/users', token);
        const users = normalizeList<AdminUser>(usersResponse, ['users', 'data']);

        setUsersById(
          users.reduce<Record<string, AdminUser>>((acc, user) => {
            if (user?.id) acc[user.id] = user;

            return acc;
          }, {}),
        );
      } catch {
        // Sans la liste utilisateurs, le dossier reste exploitable.
        setUsersById({});
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Impossible de charger les dossiers KYC.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadKyc();
  }, []);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const user = usersById[item.userId];

      const matchesSearch =
        !query ||
        getUserLabel(user).toLowerCase().includes(query) ||
        (user?.email ?? '').toLowerCase().includes(query) ||
        documentTypeLabel(item.documentType).toLowerCase().includes(query) ||
        (item.documentCountry ?? '').toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [items, usersById, search, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      waiting: items.filter((item) => isReviewable(item.status)).length,
      approved: items.filter((item) => item.status === 'approved').length,
      rejected: items.filter((item) => item.status === 'rejected').length,
    };
  }, [items]);

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const selectedUser = selected ? usersById[selected.userId] : undefined;
  const selectedSlots = selected ? getDocumentSlots(selected) : [];

  function selectRecord(id: string) {
    setSelectedId(id);
    setRejectionReason('');
    setError('');
    setSuccess('');
  }

  /**
   * Ouverture d'un document privé : fetch authentifié, Blob, object URL temporaire,
   * puis révocation. Jamais de lien direct, jamais d'URL exposée comme donnée.
   */
  async function handleDocument(
    slot: KycDocumentSlot,
    mode: 'open' | 'download',
  ) {
    if (!selected || documentBusyKey) return;

    setDocumentBusyKey(`${slot.key}-${mode}`);
    setError('');
    setSuccess('');

    let objectUrl = '';

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error('Accès administrateur requis.');
      }

      const blob = await fetchAdminFile(`/kyc/files/${slot.fileId}`, token);

      if (!blob.size) {
        throw new Error('Document indisponible.');
      }

      objectUrl = URL.createObjectURL(blob);

      if (mode === 'download') {
        const link = document.createElement('a');

        link.href = objectUrl;
        link.download = `kyc-${slot.key}-${selected.id}.${getFileExtension(blob.type)}`;
        link.rel = 'noopener';

        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        window.open(objectUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Impossible d’ouvrir le document.'));
    } finally {
      if (objectUrl) {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), OBJECT_URL_TTL_MS);
      }

      setDocumentBusyKey('');
    }
  }

  function askApprove() {
    if (!selected || reviewing) return;

    setConfirmAction({
      title: 'Approuver la vérification KYC',
      message:
        'Le compte sera marqué comme vérifié et l’utilisateur sera notifié. Cette décision est définitive.',
      details: `Utilisateur : ${getUserLabel(selectedUser)}`,
      confirmLabel: 'Approuver',
      variant: 'success',
      onConfirm: () => performReview(selected.id, 'approved'),
    });
  }

  function askReject() {
    if (!selected || reviewing) return;

    const reason = rejectionReason.trim();

    if (reason.length < REJECTION_REASON_MIN_LENGTH) {
      setError(
        `Motif de refus obligatoire (${REJECTION_REASON_MIN_LENGTH} caractères minimum).`,
      );
      return;
    }

    setConfirmAction({
      title: 'Refuser la vérification KYC',
      message:
        'Le dossier sera refusé et le motif sera transmis à l’utilisateur. Cette décision est définitive.',
      details: `Utilisateur : ${getUserLabel(selectedUser)}\nMotif : ${reason}`,
      confirmLabel: 'Refuser',
      variant: 'danger',
      onConfirm: () => performReview(selected.id, 'rejected', reason),
    });
  }

  async function performReview(
    id: string,
    status: 'approved' | 'rejected',
    reason?: string,
  ) {
    setReviewing(true);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error('Accès administrateur requis.');
      }

      // Le backend est seul maître de isKycVerified : on n'envoie que la décision.
      await fetchAdminJson(`/kyc/${id}/review`, token, {
        method: 'PATCH',
        body:
          status === 'rejected'
            ? { status, rejectionReason: reason }
            : { status },
      });

      setRejectionReason('');
      await loadKyc();

      setSuccess(
        status === 'approved'
          ? 'Vérification approuvée.'
          : 'Vérification refusée.',
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Impossible de mettre à jour la vérification.'),
      );
    } finally {
      setReviewing(false);
    }
  }

  return (
    <AdminLayout
      title="KYC"
      subtitle="Validation des documents d’identité des utilisateurs."
    >
      <section className="grid kyc-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Dossiers KYC</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">À examiner</p>
          <strong className="stat-value">{stats.waiting}</strong>
          <span className="stat-helper">En attente ou en examen</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Approuvés</p>
          <strong className="stat-value">{stats.approved}</strong>
          <span className="stat-helper">Identités vérifiées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Refusés</p>
          <strong className="stat-value">{stats.rejected}</strong>
          <span className="stat-helper">À corriger</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Dossiers KYC</h2>
            <p>{filteredItems.length} dossier(s) affiché(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un utilisateur, un document, un pays..."
            />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | KycStatus)
              }
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="under_review">En cours d’examen</option>
              <option value="approved">Vérifiés</option>
              <option value="rejected">Refusés</option>
            </select>

            <button className="btn primary" onClick={loadKyc} disabled={loading}>
              Rafraîchir
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des dossiers KYC...</p>
        ) : (
          <div className="kyc-workspace">
            <div className="kyc-list">
              {filteredItems.length === 0 ? (
                <p className="table-message">Aucun dossier KYC à examiner.</p>
              ) : (
                filteredItems.map((item) => {
                  const user = usersById[item.userId];
                  const slots = getDocumentSlots(item);

                  return (
                    <article
                      className={
                        item.id === selectedId ? 'kyc-card selected' : 'kyc-card'
                      }
                      key={item.id}
                    >
                      <div className="kyc-card-header">
                        <div>
                          <span className={statusClass(item.status)}>
                            {statusLabel(item.status)}
                          </span>
                          <h3>{getUserLabel(user)}</h3>
                          <p>{user?.email ?? '—'}</p>
                        </div>

                        <div className="kyc-meta">
                          <span>Soumis le</span>
                          <strong>{formatDate(item.createdAt)}</strong>
                        </div>
                      </div>

                      <dl className="kyc-summary">
                        <div>
                          <dt>Document</dt>
                          <dd>{documentTypeLabel(item.documentType)}</dd>
                        </div>

                        <div>
                          <dt>Pays émetteur</dt>
                          <dd>{item.documentCountry || '—'}</dd>
                        </div>

                        <div>
                          <dt>Expiration</dt>
                          <dd>{formatDay(item.documentExpirationDate)}</dd>
                        </div>
                      </dl>

                      <div className="kyc-doc-flags">
                        {slots.length === 0 ? (
                          <span className="kyc-doc-flag missing">
                            Aucun document
                          </span>
                        ) : (
                          slots.map((slot) => (
                            <span className="kyc-doc-flag" key={slot.key}>
                              {slot.label}
                            </span>
                          ))
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => selectRecord(item.id)}
                      >
                        Voir le dossier
                      </button>
                    </article>
                  );
                })
              )}
            </div>

            <aside className="kyc-detail">
              {!selected ? (
                <p className="table-message">
                  Sélectionnez un dossier pour consulter les documents.
                </p>
              ) : (
                <>
                  <header className="kyc-detail-header">
                    <span className={statusClass(selected.status)}>
                      {statusLabel(selected.status)}
                    </span>

                    <h3>{getUserLabel(selectedUser)}</h3>
                    <p>{selectedUser?.email ?? '—'}</p>
                  </header>

                  <dl className="kyc-detail-grid">
                    <div>
                      <dt>Type de document</dt>
                      <dd>{documentTypeLabel(selected.documentType)}</dd>
                    </div>

                    <div>
                      <dt>Numéro</dt>
                      <dd>{selected.documentNumber || '—'}</dd>
                    </div>

                    <div>
                      <dt>Pays émetteur</dt>
                      <dd>{selected.documentCountry || '—'}</dd>
                    </div>

                    <div>
                      <dt>Expiration</dt>
                      <dd>{formatDay(selected.documentExpirationDate)}</dd>
                    </div>

                    <div>
                      <dt>Soumis le</dt>
                      <dd>{formatDate(selected.createdAt)}</dd>
                    </div>

                    <div>
                      <dt>Mise à jour</dt>
                      <dd>{formatDate(selected.updatedAt)}</dd>
                    </div>
                  </dl>

                  <div className="kyc-doc-panel">
                    <strong>Documents privés</strong>

                    {selectedSlots.length === 0 ? (
                      <p className="kyc-doc-empty">Document indisponible.</p>
                    ) : (
                      selectedSlots.map((slot) => (
                        <div className="kyc-doc-row" key={slot.key}>
                          <span>{slot.label}</span>

                          <div className="kyc-doc-row-actions">
                            <button
                              type="button"
                              className="btn secondary"
                              onClick={() => handleDocument(slot, 'open')}
                              disabled={Boolean(documentBusyKey)}
                            >
                              {documentBusyKey === `${slot.key}-open`
                                ? 'Ouverture...'
                                : 'Ouvrir'}
                            </button>

                            <button
                              type="button"
                              className="btn secondary"
                              onClick={() => handleDocument(slot, 'download')}
                              disabled={Boolean(documentBusyKey)}
                            >
                              {documentBusyKey === `${slot.key}-download`
                                ? 'Téléchargement du document...'
                                : 'Télécharger'}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {selected.rejectionReason ? (
                    <div className="rejection-box">
                      <strong>Motif du refus</strong>
                      <p>{selected.rejectionReason}</p>
                    </div>
                  ) : null}

                  {isReviewable(selected.status) ? (
                    <div className="kyc-review">
                      <label className="kyc-reject-field">
                        <span>
                          Motif de refus ({REJECTION_REASON_MIN_LENGTH} caractères
                          minimum)
                        </span>

                        <textarea
                          value={rejectionReason}
                          onChange={(event) =>
                            setRejectionReason(event.target.value)
                          }
                          rows={3}
                          placeholder="Document illisible, informations incohérentes..."
                          disabled={reviewing}
                        />
                      </label>

                      <div className="kyc-review-actions">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={askApprove}
                          disabled={reviewing}
                        >
                          {reviewing ? 'Traitement...' : 'Approuver'}
                        </button>

                        <button
                          type="button"
                          className="btn danger"
                          onClick={askReject}
                          disabled={reviewing}
                        >
                          Refuser
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="reviewed-box">
                      <span>Revu le {formatDate(selected.reviewedAt)}</span>
                    </div>
                  )}
                </>
              )}
            </aside>
          </div>
        )}
      </section>

      <AdminConfirmModal
        action={confirmAction}
        loading={reviewing}
        onClose={() => setConfirmAction(null)}
      />
    </AdminLayout>
  );
}
