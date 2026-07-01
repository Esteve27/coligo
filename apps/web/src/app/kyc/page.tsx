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
    section03Desc: 'Obligatoire si vous modifiez vos informations personnelles.',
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
      'Ajoutez une image claire de votre document. Les fichiers seront référencés dans la demande de vérification.',
    labelFront: 'Document d\'identité — recto',
    labelBack: 'Document d\'identité — verso',
    labelProofResidence: 'Justificatif de résidence ou de correction',
    noFile: 'Aucun fichier sélectionné',
    optional: 'Optionnel',
    latestRequest: 'Dernière demande',
    recordStatus: 'Statut : ',
    recordSubmitted: 'Soumise le : ',
    recordUpdated: 'Mise à jour : ',
    backToAccount: 'Retour à mon compte',
    btnUpdatingProfile: 'Mise à jour du profil...',
    btnSubmittingKyc: 'Soumission KYC...',
    btnSubmit: 'Enregistrer et soumettre',
    confirmTitle: 'Soumettre la vérification KYC ?',
    confirmMessage:
      'Vos informations personnelles et documents justificatifs seront envoyés à l\'équipe ColiGo pour examen.',
    confirmLabel: 'Soumettre la vérification',
    cancelLabel: 'Annuler',
    successMessage:
      'Vos informations ont été enregistrées et votre demande de vérification a été soumise.',
    errorSubmit: 'Impossible de soumettre la vérification.',
    errorNoUser: 'Profil utilisateur introuvable.',
    errorChangeReason:
      'Veuillez expliquer clairement la raison de la modification de vos informations personnelles.',
    errorNoDocNumber: 'Veuillez saisir le numéro du document d\'identité.',
    errorNoFrontFile: 'Veuillez ajouter au moins le recto du document d\'identité.',
    statusApprovedLabel: 'Identité vérifiée',
    statusApprovedDesc:
      'Votre profil est vérifié. Vous pouvez continuer à utiliser ColiGo avec un niveau de confiance renforcé.',
    statusPendingLabel: 'Vérification en attente',
    statusPendingDesc:
      'Votre demande a été soumise. L\'équipe ColiGo doit encore examiner les informations et les documents fournis.',
    statusRejectedLabel: 'Vérification rejetée',
    statusRejectedDesc:
      'Votre demande précédente a été rejetée. Corrigez les informations et ajoutez une justification claire.',
    statusDraftLabel: 'Vérification à compléter',
    statusDraftDesc:
      'Complétez vos informations, ajoutez un document d\'identité et justifiez tout changement important.',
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
    section03Desc: 'Required if you are modifying your personal information.',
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
      'Add a clear image of your document. Files will be referenced in the verification request.',
    labelFront: 'Identity document — front side',
    labelBack: 'Identity document — back side',
    labelProofResidence: 'Proof of residence or correction',
    noFile: 'No file selected',
    optional: 'Optional',
    latestRequest: 'Latest request',
    recordStatus: 'Status: ',
    recordSubmitted: 'Submitted on: ',
    recordUpdated: 'Updated: ',
    backToAccount: 'Back to my account',
    btnUpdatingProfile: 'Updating profile...',
    btnSubmittingKyc: 'Submitting KYC...',
    btnSubmit: 'Save and submit',
    confirmTitle: 'Submit KYC verification?',
    confirmMessage:
      'Your personal information and supporting documents will be sent to the ColiGo team for review.',
    confirmLabel: 'Submit verification',
    cancelLabel: 'Cancel',
    successMessage:
      'Your information has been saved and your verification request has been submitted.',
    errorSubmit: 'Unable to submit the verification.',
    errorNoUser: 'Profile user not found.',
    errorChangeReason:
      'Please clearly explain the reason for modifying your personal information.',
    errorNoDocNumber: 'Please enter the identity document number.',
    errorNoFrontFile: 'Please add at least the front side of the identity document.',
    statusApprovedLabel: 'Identity verified',
    statusApprovedDesc:
      'Your profile is verified. You can continue using ColiGo with a stronger trust level.',
    statusPendingLabel: 'Verification pending',
    statusPendingDesc:
      'Your request has been submitted. The ColiGo team still needs to review the information and supporting documents.',
    statusRejectedLabel: 'Verification rejected',
    statusRejectedDesc:
      'Your previous request was rejected. Correct the information and add a clear justification.',
    statusDraftLabel: 'Verification to complete',
    statusDraftDesc:
      'Complete your information, add an identity document and justify any important change.',
    userFallback: 'User',
  },
};

function normalizeObject<T>(data: unknown): T | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  if ('data' in data && typeof (data as { data: unknown }).data === 'object') {
    return (data as { data: T }).data;
  }

  return data as T;
}

function getKycStatusView(
  status?: string,
  isKycVerified?: boolean,
  language: Language = 'fr',
): KycStatusView {
  const t = kycText[language];
  const normalized = (status ?? '').toLowerCase();

  if (isKycVerified || normalized === 'approved' || normalized === 'verified') {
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

  if (normalized === 'rejected') {
    return {
      label: t.statusRejectedLabel,
      description: t.statusRejectedDesc,
      className: 'kyc-status-rejected',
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

function getFileName(file: File | null) {
  return file?.name ?? '';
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

  const [loading, setLoading] = useState(true);
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [submittingKyc, setSubmittingKyc] = useState(false);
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

        const record = normalizeObject<KycRecord>(data);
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

    if (hasPersonalChanges && changeReason.trim().length < 12) {
      throw new Error(t.errorChangeReason);
    }

    const payload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      country: country.trim(),
      city: city.trim(),
      phone: phone.trim(),
      address: address.trim(),
      nationality: nationality.trim(),
      dateOfBirth,
      identityChangeReason: changeReason.trim(),
      identityProofType: proofType,
      identityProofFileName: getFileName(proofFile),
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

  async function submitKyc(nextUser: EditableUser) {
    if (!nextUser.id) {
      throw new Error(t.errorNoUser);
    }

    if (!documentNumber.trim()) {
      throw new Error(t.errorNoDocNumber);
    }

    if (!documentFrontFile) {
      throw new Error(t.errorNoFrontFile);
    }

    const payload = {
      userId: nextUser.id,
      firstName: nextUser.firstName,
      lastName: nextUser.lastName,
      email: nextUser.email,
      country: nextUser.country,
      city: nextUser.city,
      phone: nextUser.phone,
      address: nextUser.address,
      nationality: nextUser.nationality,
      dateOfBirth: nextUser.dateOfBirth,

      documentType,
      documentNumber: documentNumber.trim(),
      documentCountry: documentCountry.trim(),
      documentExpirationDate,

      documentFrontFileName: getFileName(documentFrontFile),
      documentBackFileName: getFileName(documentBackFile),
      proofFileName: getFileName(proofFile),

      changeReason: changeReason.trim(),
      proofType,
      submittedFrom: 'web-user-dashboard',
    };

    const submitted = await apiJson<unknown>('/kyc/submit', {
      method: 'POST',
      token,
      body: payload,
    });

    const normalizedRecord = normalizeObject<KycRecord>(submitted);

    if (normalizedRecord) {
      setKycRecord(normalizedRecord);
    } else {
      setKycRecord({
        status: 'pending',
        userId: nextUser.id,
        documentType,
        documentNumber,
        documentCountry,
      });
    }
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
      const nextUser = await submitProfileUpdate();
      setSubmittingProfile(false);

      setSubmittingKyc(true);
      await submitKyc(nextUser);
      setSubmittingKyc(false);

      setSuccess(t.successMessage);
    } catch (err) {
      setSubmittingProfile(false);
      setSubmittingKyc(false);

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

              <div className={documentFrontFile ? 'active' : ''}>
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
            <div className="account-loading">{t.loading}</div>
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
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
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
                  </label>

                  <label>
                    <span>{t.labelDob}</span>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(event) => setDateOfBirth(event.target.value)}
                    />
                  </label>
                </div>

                <label>
                  <span>{t.labelAddress}</span>
                  <input
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder={t.placeholderAddress}
                  />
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
                    required={hasPersonalChanges}
                  />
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

                <div className="kyc-upload-grid">
                  <label>
                    <span>{t.labelFront}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) =>
                        setDocumentFrontFile(event.target.files?.[0] ?? null)
                      }
                      required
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
                  disabled={submittingProfile || submittingKyc}
                >
                  {submittingProfile
                    ? t.btnUpdatingProfile
                    : submittingKyc
                      ? t.btnSubmittingKyc
                      : t.btnSubmit}
                </button>
              </div>
            </form>
          ) : null}
        </section>
      </section>
    </main>
  );
}

export default function KycPage() {
  return (
    <Suspense
      fallback={
        <main className="kyc-page">
          <div className="account-loading">Chargement...</div>
        </main>
      }
    >
      <KycPageContent />
    </Suspense>
  );
}
