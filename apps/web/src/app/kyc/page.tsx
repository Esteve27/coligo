'use client';

import Link from 'next/link';
import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  apiJson,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  type AuthUser,
} from '../../lib/api';
import ActionFeedback from '../components/ActionFeedback';
import ConfirmActionModal from '../components/ConfirmActionModal';
import AppNavbar from '../components/AppNavbar';
import { useLanguage } from '../../lib/useLanguage';
import { type Language } from '../../lib/i18n';

type EditableUser = AuthUser & {
  phone?: string;
  address?: string;
  dateOfBirth?: string;
  nationality?: string;
};

type KycRecord = {
  id?: string;
  userId?: string;
  status?: string;
  documentType?: string;
  documentNumber?: string;
  documentCountry?: string;
  rejectionReason?: string;
  reviewComment?: string;
  createdAt?: string;
  updatedAt?: string;
};

type KycStatusView = {
  label: string;
  description: string;
  className: string;
};

const USER_PROFILE_KEY = 'coligo-user-profile';

const kycText = {
  fr: {
    navSubtitle: 'Vérification d\'identité',
    eyebrowEdit: 'MODIFICATION JUSTIFIÉE',
    eyebrowVerif: 'VÉRIFICATION D\'IDENTITÉ',
    h1: 'Vérifiez votre identité et sécurisez votre profil.',
    heroDesc:
      'Cette page permet de modifier vos informations personnelles, de justifier les modifications et de soumettre les documents requis à la vérification ColiGo.',
    statusCurrentLabel: 'Statut actuel',
    rejectionPrefix: 'Motif : ',
    connectedProfile: 'Profil connecté',
    verificationSteps: 'Étapes de vérification',
    step1: 'Informations personnelles',
    step2: 'Document d\'identité',
    step3: 'Justification des modifications',
    step4: 'Documents justificatifs',
    acceptedDocsTitle: 'Documents acceptés',
    acceptedDocsDesc:
      'Passeport, carte d\'identité, permis de conduire et justificatif de résidence récent. Les fichiers doivent rester lisibles.',
    loading: 'Chargement de la vérification...',
    section01Title: 'Informations personnelles',
    section01Desc:
      'Modifiez uniquement les informations nécessaires. Toute modification doit être justifiée.',
    labelFirstName: 'Prénom',
    labelLastName: 'Nom',
    labelEmail: 'Courriel',
    labelPhone: 'Téléphone',
    labelCountry: 'Pays',
    labelCity: 'Ville',
    labelNationality: 'Nationalité',
    labelDob: 'Date de naissance',
    labelAddress: 'Adresse complète',
    placeholderAddress: 'Adresse, ville, province, code postal',
    section02Title: 'Document d\'identité',
    section02Desc:
      'Ajoutez les informations de la pièce utilisée pour la vérification.',
    labelDocType: 'Type de document',
    optPassport: 'Passeport',
    optNationalId: 'Carte nationale d\'identité',
    optDriverLicense: 'Permis de conduire',
    optResidencePermit: 'Titre de séjour',
    labelDocNumber: 'Numéro de document',
    labelDocCountry: 'Pays émetteur',
    labelDocExpiry: 'Date d\'expiration',
    section03Title: 'Justification des modifications',
    section03Desc:
      'Préparez la justification de vos modifications. Elle n\'est pas encore transmise à ColiGo.',
    labelProofType: 'Type de justification',
    optIdentityUpdate: 'Correction d\'informations personnelles',
    optAddressUpdate: 'Changement d\'adresse',
    optNameUpdate: 'Correction du nom',
    optDocUpdate: 'Nouveau document d\'identité',
    labelProofFile: 'Document justificatif supplémentaire',
    labelExplanation: 'Explication',
    placeholderExplanation:
      'Expliquez pourquoi vous modifiez ces informations et quel document permet de le justifier.',
    section04Title: 'Documents à joindre',
    section04Desc:
      'Préparez une image claire de votre document. Les fichiers ne sont pas encore transmis à ColiGo.',
    labelFront: 'Document d\'identité — recto',
    labelBack: 'Document d\'identité — verso',
    labelProofResidence: 'Justificatif de résidence ou de correction',
    selfieTitle: 'Photo de vérification',
    selfieDesc:
      'Prenez une photo de votre visage en tenant votre pièce d\'identité ou passeport à côté de votre visage. Votre visage doit être visible et le document doit être lisible.',
    selfieLabel: 'Photo du visage avec la pièce d\'identité',
    formatsHelp:
      'Formats attendus : PDF, JPG ou PNG. Taille maximale prévue : 8 Mo par fichier.',
    privacyNotice:
      'Vos documents d\'identité sont utilisés uniquement pour la vérification de votre compte ColiGo. Ils ne doivent jamais être affichés publiquement.',
    uploadPendingTitle: 'Envoi des documents indisponible pour le moment',
    uploadPendingDesc:
      'L\'envoi sécurisé des documents n\'est pas encore activé. Les fichiers que vous sélectionnez restent sur votre appareil et ne sont pas transmis. Vous pourrez soumettre votre vérification dès que l\'envoi sécurisé sera disponible.',
    notSavedYet: 'Non enregistré pour le moment',
    emailReadOnly: 'Le courriel ne peut pas être modifié depuis cette page.',
    noFile: 'Aucun fichier sélectionné',
    optional: 'Optionnel',
    latestRequest: 'Dernière demande',
    recordStatus: 'Statut : ',
    recordSubmitted: 'Soumise le : ',
    recordUpdated: 'Mise à jour : ',
    backToAccount: 'Retour à mon compte',
    btnUpdatingProfile: 'Mise à jour du profil...',
    btnSubmit: 'Enregistrer mes informations de base',
    confirmTitle: 'Enregistrer vos informations de base ?',
    confirmMessage:
      'Seules vos informations de base (prénom, nom, téléphone, pays, ville) seront enregistrées. Vos documents ne sont pas encore transmis.',
    confirmLabel: 'Enregistrer',
    cancelLabel: 'Annuler',
    successMessage:
      'Vos informations de base ont été enregistrées. Vos documents n\'ont pas encore été transmis.',
    errorSubmit: 'Impossible d\'enregistrer vos informations.',
    errorNoUser: 'Profil utilisateur introuvable.',
    statusApprovedLabel: 'Identité vérifiée',
    statusApprovedDesc:
      'Votre profil est vérifié. Vous pouvez continuer à utiliser ColiGo avec un niveau de confiance renforcé.',
    statusPendingLabel: 'Vérification en attente',
    statusPendingDesc:
      'Votre demande a été soumise. L\'équipe ColiGo doit encore examiner les informations et les documents fournis.',
    statusRejectedLabel: 'Vérification rejetée',
    statusRejectedDesc:
      'Votre demande précédente a été rejetée. Corrigez les informations et ajoutez une justification claire.',
    statusUnderReviewLabel: 'Vérification en cours d\'examen',
    statusUnderReviewDesc:
      'Votre dossier est actuellement examiné par l\'équipe ColiGo. Aucune action n\'est requise de votre part.',
    statusDraftLabel: 'Vérification à compléter',
    statusDraftDesc:
      'Complétez vos informations, ajoutez un document d\'identité et justifiez tout changement important.',
    loadingFallback: 'Chargement de la vérification...',
    userFallback: 'Utilisateur',
  },
  en: {
    navSubtitle: 'Identity verification',
    eyebrowEdit: 'JUSTIFIED CHANGE',
    eyebrowVerif: 'IDENTITY VERIFICATION',
    h1: 'Verify your identity and secure your profile.',
    heroDesc:
      'This page lets you update your personal information, justify changes, and submit the required documents to the ColiGo verification team.',
    statusCurrentLabel: 'Current status',
    rejectionPrefix: 'Reason: ',
    connectedProfile: 'Connected profile',
    verificationSteps: 'Verification steps',
    step1: 'Personal information',
    step2: 'Identity document',
    step3: 'Change justification',
    step4: 'Supporting documents',
    acceptedDocsTitle: 'Accepted documents',
    acceptedDocsDesc:
      "Passport, national ID, driver's license, and recent proof of address. Files must remain legible.",
    loading: 'Loading verification...',
    section01Title: 'Personal information',
    section01Desc:
      'Update only the information that needs changing. All modifications must be justified.',
    labelFirstName: 'First name',
    labelLastName: 'Last name',
    labelEmail: 'Email',
    labelPhone: 'Phone',
    labelCountry: 'Country',
    labelCity: 'City',
    labelNationality: 'Nationality',
    labelDob: 'Date of birth',
    labelAddress: 'Full address',
    placeholderAddress: 'Address, city, province, postal code',
    section02Title: 'Identity document',
    section02Desc: 'Enter the details of the document used for verification.',
    labelDocType: 'Document type',
    optPassport: 'Passport',
    optNationalId: 'National ID',
    optDriverLicense: "Driver's license",
    optResidencePermit: 'Residence permit',
    labelDocNumber: 'Document number',
    labelDocCountry: 'Issuing country',
    labelDocExpiry: 'Expiration date',
    section03Title: 'Change justification',
    section03Desc:
      'Prepare the justification for your changes. It is not transmitted to ColiGo yet.',
    labelProofType: 'Justification type',
    optIdentityUpdate: 'Personal information correction',
    optAddressUpdate: 'Address change',
    optNameUpdate: 'Name correction',
    optDocUpdate: 'New identity document',
    labelProofFile: 'Additional supporting document',
    labelExplanation: 'Explanation',
    placeholderExplanation:
      'Explain why you are changing this information and which document supports the change.',
    section04Title: 'Documents to attach',
    section04Desc:
      'Prepare a clear image of your document. Files are not transmitted to ColiGo yet.',
    labelFront: 'Identity document — front side',
    labelBack: 'Identity document — back side',
    labelProofResidence: 'Proof of residence or correction',
    selfieTitle: 'Verification photo',
    selfieDesc:
      'Take a photo of your face while holding your ID card or passport next to your face. Your face must be visible and the document should be readable.',
    selfieLabel: 'Photo of your face with your ID',
    formatsHelp:
      'Expected formats: PDF, JPG or PNG. Planned maximum size: 8 MB per file.',
    privacyNotice:
      'Your identity documents are used only to verify your ColiGo account. They must never be displayed publicly.',
    uploadPendingTitle: 'Document upload not available yet',
    uploadPendingDesc:
      'Secure document upload is not enabled yet. The files you select stay on your device and are not transmitted. You will be able to submit your verification as soon as secure upload is available.',
    notSavedYet: 'Not saved yet',
    emailReadOnly: 'Email cannot be changed from this page.',
    noFile: 'No file selected',
    optional: 'Optional',
    latestRequest: 'Latest request',
    recordStatus: 'Status: ',
    recordSubmitted: 'Submitted on: ',
    recordUpdated: 'Updated: ',
    backToAccount: 'Back to my account',
    btnUpdatingProfile: 'Updating profile...',
    btnSubmit: 'Save my basic information',
    confirmTitle: 'Save your basic information?',
    confirmMessage:
      'Only your basic information (first name, last name, phone, country, city) will be saved. Your documents are not transmitted yet.',
    confirmLabel: 'Save',
    cancelLabel: 'Cancel',
    successMessage:
      'Your basic information has been saved. Your documents have not been transmitted yet.',
    errorSubmit: 'Unable to save your information.',
    errorNoUser: 'Profile user not found.',
    statusApprovedLabel: 'Identity verified',
    statusApprovedDesc:
      'Your profile is verified. You can continue using ColiGo with a stronger trust level.',
    statusPendingLabel: 'Verification pending',
    statusPendingDesc:
      'Your request has been submitted. The ColiGo team still needs to review the information and supporting documents.',
    statusRejectedLabel: 'Verification rejected',
    statusRejectedDesc:
      'Your previous request was rejected. Correct the information and add a clear justification.',
    statusUnderReviewLabel: 'Verification under review',
    statusUnderReviewDesc:
      'Your file is currently being reviewed by the ColiGo team. No action is required from you.',
    statusDraftLabel: 'Verification to complete',
    statusDraftDesc:
      'Complete your information, add an identity document and justify any important change.',
    loadingFallback: 'Loading verification...',
    userFallback: 'User',
  },
};

function normalizeObject<T>(data: unknown): T | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }

  if ('data' in data && typeof (data as { data: unknown }).data === 'object') {
    return (data as { data: T }).data;
  }

  return data as T;
}

function toTimestamp(value?: string) {
  if (!value) return 0;

  const time = new Date(value).getTime();

  return Number.isNaN(time) ? 0 : time;
}

function normalizeKycRecord(data: unknown): KycRecord | null {
  const unwrapped =
    data && typeof data === 'object' && !Array.isArray(data) && 'data' in data
      ? (data as { data: unknown }).data
      : data;

  if (Array.isArray(unwrapped)) {
    const records = unwrapped as KycRecord[];

    if (records.length === 0) {
      return null;
    }

    // L'API renvoie déjà par date décroissante : reduce garde le premier à égalité.
    return records.reduce((latest, candidate) =>
      toTimestamp(candidate.createdAt) > toTimestamp(latest.createdAt)
        ? candidate
        : latest,
    );
  }

  return normalizeObject<KycRecord>(unwrapped);
}

function getKycStatusView(
  status?: string,
  isKycVerified?: boolean,
  language: Language = 'fr',
): KycStatusView {
  const t = kycText[language];
  const normalized = (status ?? '').toLowerCase();

  if (normalized === 'approved' || normalized === 'verified') {
    return {
      label: t.statusApprovedLabel,
      description: t.statusApprovedDesc,
      className: 'kyc-status-approved',
    };
  }

  if (normalized === 'pending' || normalized === 'submitted') {
    return {
      label: t.statusPendingLabel,
      description: t.statusPendingDesc,
      className: 'kyc-status-pending',
    };
  }

  if (normalized === 'under_review') {
    return {
      label: t.statusUnderReviewLabel,
      description: t.statusUnderReviewDesc,
      className: 'kyc-status-pending',
    };
  }

  if (normalized === 'rejected') {
    return {
      label: t.statusRejectedLabel,
      description: t.statusRejectedDesc,
      className: 'kyc-status-rejected',
    };
  }

  // Aucun dossier connu : on retombe sur le flag de profil, jamais l'inverse.
  if (isKycVerified) {
    return {
      label: t.statusApprovedLabel,
      description: t.statusApprovedDesc,
      className: 'kyc-status-approved',
    };
  }

  return {
    label: t.statusDraftLabel,
    description: t.statusDraftDesc,
    className: 'kyc-status-draft',
  };
}

function formatDate(value?: string, language: Language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getDisplayName(user: EditableUser | null, language: Language = 'fr') {
  const fallback = language === 'en' ? 'User' : 'Utilisateur';

  if (!user) return fallback;

  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  return fullName || user.email || fallback;
}

function updateStoredUser(user: EditableUser) {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
}

function KycPageContent() {
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode');
  const { language } = useLanguage();
  const t = kycText[language];

  const [token, setToken] = useState('');
  const [user, setUser] = useState<EditableUser | null>(null);
  const [kycRecord, setKycRecord] = useState<KycRecord | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [nationality, setNationality] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  const [documentType, setDocumentType] = useState('passport');
  const [documentNumber, setDocumentNumber] = useState('');
  const [documentCountry, setDocumentCountry] = useState('');
  const [documentExpirationDate, setDocumentExpirationDate] = useState('');

  const [changeReason, setChangeReason] = useState('');
  const [proofType, setProofType] = useState('identity_update');

  const [documentFrontFile, setDocumentFrontFile] = useState<File | null>(null);
  const [documentBackFile, setDocumentBackFile] = useState<File | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [selfieWithDocumentFile, setSelfieWithDocumentFile] =
    useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

  const activeMode =
    mode === 'identity-edit' ? 'identity-edit' : 'identity-verification';

  const statusView = useMemo(
    () => getKycStatusView(kycRecord?.status, user?.isKycVerified, language),
    [kycRecord?.status, user?.isKycVerified, language],
  );

  const hasPersonalChanges = useMemo(() => {
    if (!user) return false;

    return (
      firstName !== (user.firstName ?? '') ||
      lastName !== (user.lastName ?? '') ||
      email !== (user.email ?? '') ||
      country !== (user.country ?? '') ||
      city !== (user.city ?? '') ||
      phone !== (user.phone ?? '') ||
      address !== (user.address ?? '') ||
      nationality !== (user.nationality ?? '') ||
      dateOfBirth !== (user.dateOfBirth ?? '')
    );
  }, [
    address,
    city,
    country,
    dateOfBirth,
    email,
    firstName,
    lastName,
    nationality,
    phone,
    user,
  ]);

  useEffect(() => {
    async function loadKycPage() {
      const currentToken = getUserToken();
      const profile = getUserProfile() as EditableUser | null;

      if (!currentToken) {
        window.location.href = '/login';
        return;
      }

      setToken(currentToken);
      setUser(profile);

      setFirstName(profile?.firstName ?? '');
      setLastName(profile?.lastName ?? '');
      setEmail(profile?.email ?? '');
      setCountry(profile?.country ?? '');
      setCity(profile?.city ?? '');
      setPhone(profile?.phone ?? '');
      setAddress(profile?.address ?? '');
      setNationality(profile?.nationality ?? profile?.country ?? '');
      setDateOfBirth(profile?.dateOfBirth ?? '');
      setDocumentCountry(profile?.country ?? '');

      try {
        const data = await apiJson<unknown>('/kyc/me', {
          method: 'GET',
          token: currentToken,
        });

        const record = normalizeKycRecord(data);
        setKycRecord(record);

        if (record?.documentType) setDocumentType(record.documentType);
        if (record?.documentNumber) setDocumentNumber(record.documentNumber);
        if (record?.documentCountry) setDocumentCountry(record.documentCountry);
      } catch {
        setKycRecord(null);
      } finally {
        setLoading(false);
      }
    }

    loadKycPage();
  }, []);

  async function submitProfileUpdate() {
    if (!user?.id) {
      throw new Error(t.errorNoUser);
    }

    // UpdateUserDto n'accepte que ces champs pour un non-admin : email, role,
    // trustScore et isKycVerified sont retirés côté backend, on ne les envoie pas.
    const payload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      country: country.trim(),
      city: city.trim(),
    };

    const updated = await apiJson<unknown>(`/users/${user.id}`, {
      method: 'PATCH',
      token,
      body: payload,
    });

    const normalizedUpdatedUser = normalizeObject<EditableUser>(updated);

    const nextUser: EditableUser = {
      ...user,
      ...payload,
      ...(normalizedUpdatedUser ?? {}),
    };

    setUser(nextUser);
    updateStoredUser(nextUser);

    return nextUser;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError('');
    setSuccess('');

    const confirmed = await askForConfirmation({
      title: t.confirmTitle,
      message: t.confirmMessage,
      confirmLabel: t.confirmLabel,
      cancelLabel: t.cancelLabel,
      tone: 'success',
    });

    if (!confirmed) return;

    try {
      setSubmittingProfile(true);
      await submitProfileUpdate();
      setSubmittingProfile(false);

      setSuccess(t.successMessage);
    } catch (err) {
      setSubmittingProfile(false);

      setError(getFriendlyApiErrorMessage(err, t.errorSubmit));
    }
  }

  return (
    <main className="kyc-page">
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

      <section className="kyc-hero">
        <div>
          <span className="eyebrow dark">
            {activeMode === 'identity-edit' ? t.eyebrowEdit : t.eyebrowVerif}
          </span>

          <h1>{t.h1}</h1>

          <p>{t.heroDesc}</p>
        </div>

        <aside className={`kyc-status-card ${statusView.className}`}>
          <span>{t.statusCurrentLabel}</span>
          <strong>{statusView.label}</strong>
          <p>{statusView.description}</p>

          {kycRecord?.rejectionReason ? (
            <em>{t.rejectionPrefix}{kycRecord.rejectionReason}</em>
          ) : null}
        </aside>
      </section>

      <section className="kyc-layout">
        <aside className="kyc-side-panel">
          <div className="kyc-user-card">
            <span>{t.connectedProfile}</span>
            <strong>{getDisplayName(user, language)}</strong>
            <p>{user?.email ?? '—'}</p>
          </div>

          <div className="kyc-progress-card">
            <h2>{t.verificationSteps}</h2>

            <div className="kyc-progress-list">
              <div className="active">
                <span>1</span>
                <p>{t.step1}</p>
              </div>

              <div className={documentNumber ? 'active' : ''}>
                <span>2</span>
                <p>{t.step2}</p>
              </div>

              <div className={changeReason || !hasPersonalChanges ? 'active' : ''}>
                <span>3</span>
                <p>{t.step3}</p>
              </div>

              <div
                className={
                  documentFrontFile && selfieWithDocumentFile ? 'active' : ''
                }
              >
                <span>4</span>
                <p>{t.step4}</p>
              </div>
            </div>
          </div>

          <div className="kyc-help-card">
            <h2>{t.acceptedDocsTitle}</h2>
            <p>{t.acceptedDocsDesc}</p>
          </div>
        </aside>

        <section className="kyc-form-card">
          {loading ? (
            <div
              className="kyc-skeleton"
              role="status"
              aria-busy="true"
              aria-label={t.loading}
            >
              <span className="kyc-skeleton-line lg" />
              <span className="kyc-skeleton-line" />
              <span className="kyc-skeleton-line" />
              <span className="kyc-skeleton-block" />
              <span className="kyc-skeleton-block" />
            </div>
          ) : null}

          {!loading ? (
            <form className="kyc-form" onSubmit={handleSubmit}>
              <div className="kyc-form-section">
                <div className="kyc-form-heading">
                  <span>01</span>
                  <div>
                    <h2>{t.section01Title}</h2>
                    <p>{t.section01Desc}</p>
                  </div>
                </div>

                <div className="kyc-form-grid">
                  <label>
                    <span>{t.labelFirstName}</span>
                    <input
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>{t.labelLastName}</span>
                    <input
                      value={lastName}
                      onChange={(event) => setLastName(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>{t.labelEmail}</span>
                    <input type="email" value={email} readOnly disabled />
                    <small className="kyc-field-note">{t.emailReadOnly}</small>
                  </label>

                  <label>
                    <span>{t.labelPhone}</span>
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+1 000 000 0000"
                    />
                  </label>

                  <label>
                    <span>{t.labelCountry}</span>
                    <input
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>{t.labelCity}</span>
                    <input
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>{t.labelNationality}</span>
                    <input
                      value={nationality}
                      onChange={(event) => setNationality(event.target.value)}
                    />
                    <small className="kyc-field-note">{t.notSavedYet}</small>
                  </label>

                  <label>
                    <span>{t.labelDob}</span>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(event) => setDateOfBirth(event.target.value)}
                    />
                    <small className="kyc-field-note">{t.notSavedYet}</small>
                  </label>
                </div>

                <label>
                  <span>{t.labelAddress}</span>
                  <input
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder={t.placeholderAddress}
                  />
                  <small className="kyc-field-note">{t.notSavedYet}</small>
                </label>
              </div>

              <div className="kyc-form-section">
                <div className="kyc-form-heading">
                  <span>02</span>
                  <div>
                    <h2>{t.section02Title}</h2>
                    <p>{t.section02Desc}</p>
                  </div>
                </div>

                <div className="kyc-form-grid">
                  <label>
                    <span>{t.labelDocType}</span>
                    <select
                      value={documentType}
                      onChange={(event) => setDocumentType(event.target.value)}
                      required
                    >
                      <option value="passport">{t.optPassport}</option>
                      <option value="national_id">{t.optNationalId}</option>
                      <option value="driver_license">{t.optDriverLicense}</option>
                      <option value="residence_permit">{t.optResidencePermit}</option>
                    </select>
                  </label>

                  <label>
                    <span>{t.labelDocNumber}</span>
                    <input
                      value={documentNumber}
                      onChange={(event) => setDocumentNumber(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>{t.labelDocCountry}</span>
                    <input
                      value={documentCountry}
                      onChange={(event) => setDocumentCountry(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>{t.labelDocExpiry}</span>
                    <input
                      type="date"
                      value={documentExpirationDate}
                      onChange={(event) =>
                        setDocumentExpirationDate(event.target.value)
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="kyc-form-section">
                <div className="kyc-form-heading">
                  <span>03</span>
                  <div>
                    <h2>{t.section03Title}</h2>
                    <p>{t.section03Desc}</p>
                  </div>
                </div>

                <div className="kyc-form-grid">
                  <label>
                    <span>{t.labelProofType}</span>
                    <select
                      value={proofType}
                      onChange={(event) => setProofType(event.target.value)}
                    >
                      <option value="identity_update">{t.optIdentityUpdate}</option>
                      <option value="address_update">{t.optAddressUpdate}</option>
                      <option value="name_update">{t.optNameUpdate}</option>
                      <option value="document_update">{t.optDocUpdate}</option>
                    </select>
                  </label>

                  <label>
                    <span>{t.labelProofFile}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) =>
                        setProofFile(event.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>

                <label>
                  <span>{t.labelExplanation}</span>
                  <textarea
                    value={changeReason}
                    onChange={(event) => setChangeReason(event.target.value)}
                    placeholder={t.placeholderExplanation}
                  />
                  <small className="kyc-field-note">{t.notSavedYet}</small>
                </label>
              </div>

              <div className="kyc-form-section">
                <div className="kyc-form-heading">
                  <span>04</span>
                  <div>
                    <h2>{t.section04Title}</h2>
                    <p>{t.section04Desc}</p>
                  </div>
                </div>

                <div className="kyc-upload-pending" role="status">
                  <strong>{t.uploadPendingTitle}</strong>
                  <p>{t.uploadPendingDesc}</p>
                </div>

                <div className="kyc-upload-grid">
                  <label>
                    <span>{t.labelFront}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) =>
                        setDocumentFrontFile(event.target.files?.[0] ?? null)
                      }
                    />
                    <small>{documentFrontFile?.name ?? t.noFile}</small>
                  </label>

                  <label>
                    <span>{t.labelBack}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) =>
                        setDocumentBackFile(event.target.files?.[0] ?? null)
                      }
                    />
                    <small>{documentBackFile?.name ?? t.optional}</small>
                  </label>

                  <label>
                    <span>{t.labelProofResidence}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) =>
                        setProofFile(event.target.files?.[0] ?? null)
                      }
                    />
                    <small>{proofFile?.name ?? t.optional}</small>
                  </label>
                </div>

                <div className="kyc-selfie-block">
                  <h3>{t.selfieTitle}</h3>
                  <p>{t.selfieDesc}</p>

                  <label>
                    <span>{t.selfieLabel}</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      onChange={(event) =>
                        setSelfieWithDocumentFile(event.target.files?.[0] ?? null)
                      }
                    />
                    <small>{selfieWithDocumentFile?.name ?? t.noFile}</small>
                  </label>
                </div>

                <p className="kyc-upload-help">{t.formatsHelp}</p>

                <div className="kyc-privacy-note">
                  <p>{t.privacyNotice}</p>
                </div>
              </div>

              {kycRecord ? (
                <div className="kyc-current-record">
                  <strong>{t.latestRequest}</strong>
                  <span>{t.recordStatus}{kycRecord.status ?? '—'}</span>
                  <span>{t.recordSubmitted}{formatDate(kycRecord.createdAt, language)}</span>
                  <span>{t.recordUpdated}{formatDate(kycRecord.updatedAt, language)}</span>
                </div>
              ) : null}

              <ActionFeedback type="error" message={error} onDismiss={() => setError('')} />
              <ActionFeedback type="success" message={success} onDismiss={() => setSuccess('')} />

              <div className="kyc-actions">
                <Link href="/account" className="btn secondary">
                  {t.backToAccount}
                </Link>

                <button
                  type="submit"
                  className="btn primary"
                  disabled={submittingProfile}
                >
                  {submittingProfile ? t.btnUpdatingProfile : t.btnSubmit}
                </button>
              </div>
            </form>
          ) : null}
        </section>
      </section>
    </main>
  );
}

function KycPageFallback() {
  const { language } = useLanguage();

  return (
    <main className="kyc-page">
      <div className="account-loading">{kycText[language].loadingFallback}</div>
    </main>
  );
}

export default function KycPage() {
  return (
    <Suspense fallback={<KycPageFallback />}>
      <KycPageContent />
    </Suspense>
  );
}
