'use client';

import Link from 'next/link';
import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import {
  ApiError,
  apiJson,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  uploadKycFile,
  type AuthUser,
  type KycUploadResponse,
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

const KYC_MAX_FILE_BYTES = 8 * 1024 * 1024;
const DOCUMENT_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png'];

/** Statuts pour lesquels le backend refuse un nouveau dossier. */
const LOCKED_KYC_STATUSES = [
  'pending',
  'submitted',
  'under_review',
  'approved',
  'verified',
];

function getFileExtension(file: File) {
  return file.name.split('.').pop()?.toLowerCase() ?? '';
}

function hasAllowedExtension(file: File, extensions: string[]) {
  return extensions.includes(getFileExtension(file));
}

function isApprovedKycStatus(status?: string) {
  const normalized = (status ?? '').toLowerCase();

  return normalized === 'approved' || normalized === 'verified';
}

/** Verrou derive du dossier KYC reel, jamais de isKycVerified. */
function isLockedKycStatus(status?: string) {
  return LOCKED_KYC_STATUSES.includes((status ?? '').toLowerCase());
}

const kycText = {
  fr: {
    navSubtitle: 'Vérification d\'identité',
    eyebrowVerif: 'VÉRIFICATION D\'IDENTITÉ',
    h1: 'Vérifiez votre identité et sécurisez votre profil.',
    heroDesc:
      'Cette page permet de vérifier votre identité auprès de ColiTrip : informations de base, pièce d\'identité et photo de vérification.',
    statusCurrentLabel: 'Statut actuel',
    rejectionPrefix: 'Motif : ',
    connectedProfile: 'Profil connecté',
    verificationSteps: 'Étapes de vérification',
    step1: 'Informations personnelles',
    step2: 'Pièce d\'identité',
    step3: 'Photo avec pièce',
    step4: 'Confidentialité',
    stepBadge: 'Étape',
    acceptedDocsTitle: 'Documents acceptés',
    acceptedDocsDesc:
      'Passeport, carte d\'identité, permis de conduire ou titre de séjour. Les fichiers doivent rester lisibles.',
    loading: 'Chargement de la vérification...',
    section01Title: 'Informations personnelles',
    section01Desc:
      'Ces informations doivent correspondre exactement à celles de votre pièce d\'identité.',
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
    section02Title: 'Pièce d\'identité',
    section02Desc:
      'Renseignez la pièce utilisée pour la vérification, puis préparez son image.',
    labelDocType: 'Type de document',
    optPassport: 'Passeport',
    optNationalId: 'Carte nationale d\'identité',
    optDriverLicense: 'Permis de conduire',
    optResidencePermit: 'Titre de séjour',
    labelDocNumber: 'Numéro de document',
    labelDocCountry: 'Pays émetteur',
    labelDocExpiry: 'Date d\'expiration',
    section03Title: 'Photo avec pièce d\'identité',
    section03Desc:
      'Cette photo permet de confirmer que la pièce vous appartient réellement.',
    uploadActionPhoto: 'Prendre une photo',
    uploadActionChangePhoto: 'Changer la photo',
    uploadActionFile: 'Sélectionner un fichier',
    uploadActionChange: 'Changer le fichier',
    selfieGuideTitle: 'Consignes pour la photo',
    selfieCheck1: 'Votre visage doit être entièrement visible.',
    selfieCheck2:
      'Tenez votre pièce d\'identité ou passeport à côté de votre visage.',
    selfieCheck3: 'Le document doit être lisible.',
    selfieCheck4: 'Évitez les photos floues, sombres ou coupées.',
    selfieCameraHint:
      'Prenez la photo directement avec votre téléphone si possible.',
    selfieDeviceHint:
      'Sur téléphone, l\'appareil photo peut s\'ouvrir directement. Sur ordinateur, sélectionnez une photo déjà prise.',
    section04Title: 'Confidentialité et vérification',
    section04Desc: 'Comment vos documents sont traités par ColiTrip.',
    requiredTag: 'Obligatoire',
    optionalTag: 'Optionnel',
    requiredLegend: '* Champs obligatoires',
    autoVerificationNotice:
      'Les documents seront analysés par le système de vérification ColiTrip, puis une validation finale pourra être effectuée par l\'équipe ColiTrip si nécessaire.',
    labelFront: 'Document d\'identité — recto',
    labelBack: 'Document d\'identité — verso',
    selfieLabel: 'Photo du visage avec la pièce d\'identité',
    formatsHelp:
      'Formats acceptés : PDF, JPG ou PNG pour la pièce d\'identité, JPG ou PNG pour la photo avec pièce. Taille maximale : 8 Mo par fichier.',
    privacyNotice:
      'Vos documents d\'identité sont utilisés uniquement pour la vérification de votre compte ColiTrip. Ils ne doivent jamais être affichés publiquement.',
    secureUploadTitle: 'Envoi sécurisé des documents',
    secureUploadDesc:
      'Vos fichiers sont transmis uniquement pour la vérification de votre compte. Ils ne sont jamais affichés publiquement.',
    notSavedYet: 'Non enregistré pour le moment',
    emailReadOnly: 'Le courriel ne peut pas être modifié depuis cette page.',
    noFile: 'Aucun fichier sélectionné',
    latestRequest: 'Dernière demande',
    recordStatus: 'Statut : ',
    recordSubmitted: 'Soumise le : ',
    recordUpdated: 'Mise à jour : ',
    backToAccount: 'Retour à mon compte',
    btnSubmitting: 'Envoi de la vérification...',
    btnSubmit: 'Soumettre ma vérification d\'identité',
    confirmTitle: 'Soumettre votre vérification d\'identité ?',
    confirmMessage:
      'Vos informations de base et vos documents seront envoyés à ColiTrip pour vérification. Votre identité ne sera pas validée immédiatement : le dossier doit d\'abord être examiné.',
    confirmLabel: 'Soumettre',
    cancelLabel: 'Annuler',
    successMessage:
      'Votre vérification d\'identité a été soumise. Elle sera examinée par ColiTrip avant validation.',
    stepProfile: 'Enregistrement de vos informations...',
    stepFront: 'Envoi du recto de votre pièce...',
    stepBack: 'Envoi du verso de votre pièce...',
    stepSelfie: 'Envoi de la photo avec pièce...',
    stepSubmit: 'Finalisation de la vérification...',
    lockedPendingTitle: 'Vérification déjà en cours',
    lockedPendingDesc: 'Votre vérification est déjà en cours d\'examen.',
    lockedApprovedTitle: 'Identité déjà vérifiée',
    lockedApprovedDesc: 'Votre identité est déjà vérifiée.',
    errorSubmit: 'Impossible d\'envoyer les documents. Veuillez réessayer.',
    errorMissingDocumentFields:
      'Veuillez renseigner le type, le numéro, le pays émetteur et la date d\'expiration de votre pièce.',
    errorMissingFront:
      'Veuillez sélectionner le recto de votre pièce d\'identité.',
    errorMissingSelfie:
      'Veuillez sélectionner une photo de vous avec votre pièce d\'identité.',
    errorDocumentFormat:
      'La pièce d\'identité doit être un fichier PDF, JPG ou PNG.',
    errorSelfieFormat: 'La photo avec pièce doit être une image JPG ou PNG.',
    errorFileTooLarge: 'Chaque fichier doit faire 8 Mo maximum.',
    errorUnauthorized:
      'Votre session a expiré. Veuillez vous reconnecter, puis réessayer.',
    errorForbidden: 'Vous n\'êtes pas autorisé à effectuer cette action.',
    errorTooManyAttempts:
      'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.',
    errorServer:
      'Le service de vérification est momentanément indisponible. Veuillez réessayer plus tard.',
    errorNoUser: 'Profil utilisateur introuvable.',
    statusApprovedLabel: 'Identité vérifiée',
    statusApprovedDesc:
      'Votre profil est vérifié. Vous pouvez continuer à utiliser ColiTrip avec un niveau de confiance renforcé.',
    statusPendingLabel: 'Vérification en attente',
    statusPendingDesc:
      'Votre demande a été soumise. L\'équipe ColiTrip doit encore examiner les informations et les documents fournis.',
    statusRejectedLabel: 'Vérification rejetée',
    statusRejectedDesc:
      'Votre demande précédente a été rejetée. Corrigez vos informations et préparez une pièce d\'identité lisible.',
    statusUnderReviewLabel: 'Vérification en cours d\'examen',
    statusUnderReviewDesc:
      'Votre dossier est actuellement examiné par l\'équipe ColiTrip. Aucune action n\'est requise de votre part.',
    statusDraftLabel: 'Vérification à compléter',
    statusDraftDesc:
      'Complétez vos informations, préparez votre pièce d\'identité et votre photo de vérification.',
    loadingFallback: 'Chargement de la vérification...',
    userFallback: 'Utilisateur',
  },
  en: {
    navSubtitle: 'Identity verification',
    eyebrowVerif: 'IDENTITY VERIFICATION',
    h1: 'Verify your identity and secure your profile.',
    heroDesc:
      'This page lets you verify your identity with ColiTrip: basic information, identity document and verification photo.',
    statusCurrentLabel: 'Current status',
    rejectionPrefix: 'Reason: ',
    connectedProfile: 'Connected profile',
    verificationSteps: 'Verification steps',
    step1: 'Personal information',
    step2: 'Identity document',
    step3: 'Photo with ID',
    step4: 'Privacy',
    stepBadge: 'Step',
    acceptedDocsTitle: 'Accepted documents',
    acceptedDocsDesc:
      "Passport, national ID, driver's license or residence permit. Files must remain legible.",
    loading: 'Loading verification...',
    section01Title: 'Personal information',
    section01Desc:
      'This information must exactly match the details on your identity document.',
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
    section02Desc:
      'Enter the document used for verification, then prepare its image.',
    labelDocType: 'Document type',
    optPassport: 'Passport',
    optNationalId: 'National ID',
    optDriverLicense: "Driver's license",
    optResidencePermit: 'Residence permit',
    labelDocNumber: 'Document number',
    labelDocCountry: 'Issuing country',
    labelDocExpiry: 'Expiration date',
    section03Title: 'Photo with your ID',
    section03Desc:
      'This photo confirms that the document actually belongs to you.',
    uploadActionPhoto: 'Take a photo',
    uploadActionChangePhoto: 'Change photo',
    uploadActionFile: 'Select a file',
    uploadActionChange: 'Change file',
    selfieGuideTitle: 'Photo guidelines',
    selfieCheck1: 'Your face must be fully visible.',
    selfieCheck2: 'Hold your ID card or passport next to your face.',
    selfieCheck3: 'The document should be readable.',
    selfieCheck4: 'Avoid blurry, dark or cropped photos.',
    selfieCameraHint: 'If possible, take the photo directly with your phone.',
    selfieDeviceHint:
      'On mobile, the camera may open directly. On desktop, select a photo you already took.',
    section04Title: 'Privacy and verification',
    section04Desc: 'How your documents are handled by ColiTrip.',
    requiredTag: 'Required',
    optionalTag: 'Optional',
    requiredLegend: '* Required fields',
    autoVerificationNotice:
      'Documents will be analyzed by ColiTrip\'s verification system, and a final review may be performed by the ColiTrip team if needed.',
    labelFront: 'Identity document — front side',
    labelBack: 'Identity document — back side',
    selfieLabel: 'Photo of your face with your ID',
    formatsHelp:
      'Accepted formats: PDF, JPG or PNG for the identity document, JPG or PNG for the photo with your ID. Maximum size: 8 MB per file.',
    privacyNotice:
      'Your identity documents are used only to verify your ColiTrip account. They must never be displayed publicly.',
    secureUploadTitle: 'Secure document upload',
    secureUploadDesc:
      'Your files are sent only to verify your account. They are never displayed publicly.',
    notSavedYet: 'Not saved yet',
    emailReadOnly: 'Email cannot be changed from this page.',
    noFile: 'No file selected',
    latestRequest: 'Latest request',
    recordStatus: 'Status: ',
    recordSubmitted: 'Submitted on: ',
    recordUpdated: 'Updated: ',
    backToAccount: 'Back to my account',
    btnSubmitting: 'Submitting verification...',
    btnSubmit: 'Submit my identity verification',
    confirmTitle: 'Submit your identity verification?',
    confirmMessage:
      'Your basic information and your documents will be sent to ColiTrip for verification. Your identity will not be approved immediately: the request must be reviewed first.',
    confirmLabel: 'Submit',
    cancelLabel: 'Cancel',
    successMessage:
      'Your identity verification has been submitted. It will be reviewed by ColiTrip before approval.',
    stepProfile: 'Saving your information...',
    stepFront: 'Uploading the front of your ID...',
    stepBack: 'Uploading the back of your ID...',
    stepSelfie: 'Uploading the photo with your ID...',
    stepSubmit: 'Finalizing your verification...',
    lockedPendingTitle: 'Verification already in progress',
    lockedPendingDesc: 'Your verification is already under review.',
    lockedApprovedTitle: 'Identity already verified',
    lockedApprovedDesc: 'Your identity is already verified.',
    errorSubmit: 'Unable to send your documents. Please try again.',
    errorMissingDocumentFields:
      'Please provide the type, number, issuing country and expiration date of your document.',
    errorMissingFront: 'Please select the front side of your identity document.',
    errorMissingSelfie: 'Please select a photo of yourself with your ID.',
    errorDocumentFormat: 'The identity document must be a PDF, JPG or PNG file.',
    errorSelfieFormat: 'The photo with your ID must be a JPG or PNG image.',
    errorFileTooLarge: 'Each file must be 8 MB or smaller.',
    errorUnauthorized:
      'Your session has expired. Please sign in again, then retry.',
    errorForbidden: 'You are not allowed to perform this action.',
    errorTooManyAttempts:
      'Too many attempts. Please wait a moment before trying again.',
    errorServer:
      'The verification service is temporarily unavailable. Please try again later.',
    errorNoUser: 'Profile user not found.',
    statusApprovedLabel: 'Identity verified',
    statusApprovedDesc:
      'Your profile is verified. You can continue using ColiTrip with a stronger trust level.',
    statusPendingLabel: 'Verification pending',
    statusPendingDesc:
      'Your request has been submitted. The ColiTrip team still needs to review the information and supporting documents.',
    statusRejectedLabel: 'Verification rejected',
    statusRejectedDesc:
      'Your previous request was rejected. Correct your information and prepare a legible identity document.',
    statusUnderReviewLabel: 'Verification under review',
    statusUnderReviewDesc:
      'Your file is currently being reviewed by the ColiTrip team. No action is required from you.',
    statusDraftLabel: 'Verification to complete',
    statusDraftDesc:
      'Complete your information, prepare your identity document and your verification photo.',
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

function KycSectionHeading({
  step,
  stepLabel,
  title,
  description,
}: {
  step: number;
  stepLabel: string;
  title: string;
  description: string;
}) {
  return (
    <div className="kyc-form-heading">
      <span className="kyc-step-badge">
        <em>{step}</em>
        {stepLabel}
      </span>

      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

function KycUploadCard({
  id,
  label,
  tagLabel,
  tagRequired,
  accept,
  capture,
  file,
  actionLabel,
  changeLabel,
  emptyLabel,
  onSelect,
}: {
  id: string;
  label: string;
  tagLabel: string;
  tagRequired?: boolean;
  accept: string;
  capture?: 'user' | 'environment';
  file: File | null;
  actionLabel: string;
  changeLabel: string;
  emptyLabel: string;
  onSelect: (file: File | null) => void;
}) {
  return (
    <label className="kyc-upload-card" htmlFor={id}>
      <input
        id={id}
        className="kyc-file-input-hidden"
        type="file"
        accept={accept}
        capture={capture}
        onChange={(event) => onSelect(event.target.files?.[0] ?? null)}
      />

      <span className="kyc-upload-card-main">
        <span className="kyc-upload-card-label">
          {label}
          <em className={tagRequired ? 'kyc-tag required' : 'kyc-tag'}>
            {tagLabel}
          </em>
        </span>

        <span
          className={
            file ? 'kyc-upload-file-name selected' : 'kyc-upload-file-name'
          }
        >
          {file?.name ?? emptyLabel}
        </span>
      </span>

      <span className="kyc-upload-action">
        {file ? changeLabel : actionLabel}
      </span>
    </label>
  );
}

function KycSelfieIllustration() {
  return (
    <div className="kyc-selfie-illustration" aria-hidden="true">
      <div className="kyc-selfie-person">
        <span className="kyc-selfie-face" />
        <span className="kyc-selfie-shoulders" />
      </div>

      <div className="kyc-selfie-id-card">
        <span className="kyc-selfie-id-photo" />
        <span className="kyc-selfie-id-lines">
          <i className="kyc-selfie-id-line" />
          <i className="kyc-selfie-id-line short" />
          <i className="kyc-selfie-id-line" />
        </span>
      </div>
    </div>
  );
}

function KycPageContent() {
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

  const [documentFrontFile, setDocumentFrontFile] = useState<File | null>(null);
  const [documentBackFile, setDocumentBackFile] = useState<File | null>(null);
  const [selfieWithDocumentFile, setSelfieWithDocumentFile] =
    useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [submittingKyc, setSubmittingKyc] = useState(false);
  const [uploadStepLabel, setUploadStepLabel] = useState('');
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

  const statusView = useMemo(
    () => getKycStatusView(kycRecord?.status, user?.isKycVerified, language),
    [kycRecord?.status, user?.isKycVerified, language],
  );

  const submissionLocked = isLockedKycStatus(kycRecord?.status);
  const submissionApproved = isApprovedKycStatus(kycRecord?.status);

  const lockedNotice = submissionLocked
    ? {
        title: submissionApproved ? t.lockedApprovedTitle : t.lockedPendingTitle,
        description: submissionApproved
          ? t.lockedApprovedDesc
          : t.lockedPendingDesc,
      }
    : null;

  function getFileValidationError(
    frontFile: File,
    backFile: File | null,
    selfieFile: File,
  ) {
    if (!hasAllowedExtension(frontFile, DOCUMENT_EXTENSIONS)) {
      return t.errorDocumentFormat;
    }

    if (backFile && !hasAllowedExtension(backFile, DOCUMENT_EXTENSIONS)) {
      return t.errorDocumentFormat;
    }

    // Le PDF est refusé ici, avant tout appel réseau : le backend l'exige aussi.
    if (!hasAllowedExtension(selfieFile, IMAGE_EXTENSIONS)) {
      return t.errorSelfieFormat;
    }

    const files = [frontFile, backFile, selfieFile].filter(Boolean) as File[];

    if (files.some((file) => file.size > KYC_MAX_FILE_BYTES)) {
      return t.errorFileTooLarge;
    }

    return '';
  }

  function getKycErrorMessage(err: unknown) {
    if (err instanceof ApiError) {
      if (err.statusCode === 401) return t.errorUnauthorized;
      if (err.statusCode === 403) return t.errorForbidden;
      if (err.statusCode === 413) return t.errorFileTooLarge;
      if (err.statusCode === 429) return t.errorTooManyAttempts;
      if (err.statusCode >= 500) return t.errorServer;
    }

    return getFriendlyApiErrorMessage(err, t.errorSubmit);
  }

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

    // Dossier déjà actif : aucun upload, aucun submit, aucun appel réseau.
    if (submissionLocked || submittingKyc) {
      return;
    }

    if (
      !documentType ||
      !documentNumber.trim() ||
      !documentCountry.trim() ||
      !documentExpirationDate
    ) {
      setError(t.errorMissingDocumentFields);
      return;
    }

    const frontFile = documentFrontFile;
    const selfieFile = selfieWithDocumentFile;

    if (!frontFile) {
      setError(t.errorMissingFront);
      return;
    }

    if (!selfieFile) {
      setError(t.errorMissingSelfie);
      return;
    }

    const fileError = getFileValidationError(
      frontFile,
      documentBackFile,
      selfieFile,
    );

    if (fileError) {
      setError(fileError);
      return;
    }

    const confirmed = await askForConfirmation({
      title: t.confirmTitle,
      message: t.confirmMessage,
      confirmLabel: t.confirmLabel,
      cancelLabel: t.cancelLabel,
      tone: 'success',
    });

    if (!confirmed) return;

    try {
      setSubmittingKyc(true);

      setUploadStepLabel(t.stepProfile);
      await submitProfileUpdate();

      setUploadStepLabel(t.stepFront);
      const front: KycUploadResponse = await uploadKycFile(
        frontFile,
        'document_front',
        token,
      );

      let backFileId: string | undefined;

      if (documentBackFile) {
        setUploadStepLabel(t.stepBack);

        const back = await uploadKycFile(
          documentBackFile,
          'document_back',
          token,
        );

        backFileId = back.fileId;
      }

      setUploadStepLabel(t.stepSelfie);
      const selfie = await uploadKycFile(
        selfieFile,
        'selfie_with_document',
        token,
      );

      setUploadStepLabel(t.stepSubmit);

      // Les fileId ne servent qu'à ce corps de requête : jamais rendus, jamais stockés.
      const submitted = await apiJson<unknown>('/kyc/submit', {
        method: 'POST',
        token,
        body: {
          documentType,
          documentNumber: documentNumber.trim(),
          documentCountry: documentCountry.trim(),
          documentExpirationDate,
          documentFrontFileId: front.fileId,
          ...(backFileId ? { documentBackFileId: backFileId } : {}),
          selfieWithDocumentFileId: selfie.fileId,
        },
      });

      const record = normalizeKycRecord(submitted);

      if (record) {
        setKycRecord(record);
      }

      setSuccess(t.successMessage);
    } catch (err) {
      setError(getKycErrorMessage(err));
    } finally {
      setSubmittingKyc(false);
      setUploadStepLabel('');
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
          <span className="eyebrow dark">{t.eyebrowVerif}</span>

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

              <div className={selfieWithDocumentFile ? 'active' : ''}>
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
                <KycSectionHeading
                  step={1}
                  stepLabel={t.stepBadge}
                  title={t.section01Title}
                  description={t.section01Desc}
                />

                <div className="kyc-form-grid">
                  <label>
                    <span>
                      {t.labelFirstName}
                      <em className="kyc-required">*</em>
                    </span>
                    <input
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>
                      {t.labelLastName}
                      <em className="kyc-required">*</em>
                    </span>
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
                    <span>
                      {t.labelPhone}
                      <em className="kyc-required">*</em>
                    </span>
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+1 000 000 0000"
                      required
                    />
                  </label>

                  <label>
                    <span>
                      {t.labelCountry}
                      <em className="kyc-required">*</em>
                    </span>
                    <input
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>
                      {t.labelCity}
                      <em className="kyc-required">*</em>
                    </span>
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

                <p className="kyc-required-legend">{t.requiredLegend}</p>
              </div>

              <div className="kyc-form-section">
                <KycSectionHeading
                  step={2}
                  stepLabel={t.stepBadge}
                  title={t.section02Title}
                  description={t.section02Desc}
                />

                <div className="kyc-form-grid">
                  <label>
                    <span>
                      {t.labelDocType}
                      <em className="kyc-required">*</em>
                    </span>
                    <select
                      value={documentType}
                      onChange={(event) => setDocumentType(event.target.value)}
                    >
                      <option value="passport">{t.optPassport}</option>
                      <option value="national_id">{t.optNationalId}</option>
                      <option value="driver_license">{t.optDriverLicense}</option>
                      <option value="residence_permit">{t.optResidencePermit}</option>
                    </select>
                  </label>

                  <label>
                    <span>
                      {t.labelDocNumber}
                      <em className="kyc-required">*</em>
                    </span>
                    <input
                      value={documentNumber}
                      onChange={(event) => setDocumentNumber(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>
                      {t.labelDocCountry}
                      <em className="kyc-required">*</em>
                    </span>
                    <input
                      value={documentCountry}
                      onChange={(event) => setDocumentCountry(event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>
                      {t.labelDocExpiry}
                      <em className="kyc-required">*</em>
                    </span>
                    <input
                      type="date"
                      value={documentExpirationDate}
                      onChange={(event) =>
                        setDocumentExpirationDate(event.target.value)
                      }
                      required
                    />
                  </label>
                </div>

                <div className="kyc-upload-secure" role="note">
                  <strong>{t.secureUploadTitle}</strong>
                  <p>{t.secureUploadDesc}</p>
                </div>

                <div className="kyc-upload-grid two">
                  <KycUploadCard
                    id="kyc-document-front-upload"
                    label={t.labelFront}
                    tagLabel={t.requiredTag}
                    tagRequired
                    accept=".pdf,.jpg,.jpeg,.png"
                    file={documentFrontFile}
                    actionLabel={t.uploadActionFile}
                    changeLabel={t.uploadActionChange}
                    emptyLabel={t.noFile}
                    onSelect={setDocumentFrontFile}
                  />

                  <KycUploadCard
                    id="kyc-document-back-upload"
                    label={t.labelBack}
                    tagLabel={t.optionalTag}
                    accept=".pdf,.jpg,.jpeg,.png"
                    file={documentBackFile}
                    actionLabel={t.uploadActionFile}
                    changeLabel={t.uploadActionChange}
                    emptyLabel={t.noFile}
                    onSelect={setDocumentBackFile}
                  />
                </div>

                <p className="kyc-upload-help">{t.formatsHelp}</p>
              </div>

              <div className="kyc-form-section">
                <KycSectionHeading
                  step={3}
                  stepLabel={t.stepBadge}
                  title={t.section03Title}
                  description={t.section03Desc}
                />

                <div className="kyc-selfie-block">
                  <div className="kyc-selfie-guide">
                    <KycSelfieIllustration />

                    <div className="kyc-selfie-checklist">
                      <strong>{t.selfieGuideTitle}</strong>

                      <ul>
                        <li>{t.selfieCheck1}</li>
                        <li>{t.selfieCheck2}</li>
                        <li>{t.selfieCheck3}</li>
                        <li>{t.selfieCheck4}</li>
                      </ul>
                    </div>
                  </div>

                  <KycUploadCard
                    id="kyc-selfie-upload"
                    label={t.selfieLabel}
                    tagLabel={t.requiredTag}
                    tagRequired
                    accept="image/*"
                    capture="user"
                    file={selfieWithDocumentFile}
                    actionLabel={t.uploadActionPhoto}
                    changeLabel={t.uploadActionChangePhoto}
                    emptyLabel={t.noFile}
                    onSelect={setSelfieWithDocumentFile}
                  />

                  <p className="kyc-camera-hint">
                    {t.selfieCameraHint}
                    <span>{t.selfieDeviceHint}</span>
                  </p>
                </div>
              </div>

              <div className="kyc-form-section">
                <KycSectionHeading
                  step={4}
                  stepLabel={t.stepBadge}
                  title={t.section04Title}
                  description={t.section04Desc}
                />

                <div className="kyc-privacy-note">
                  <p>{t.privacyNotice}</p>
                </div>

                <div className="kyc-verification-note">
                  <p>{t.autoVerificationNotice}</p>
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

              {lockedNotice ? (
                <div className="kyc-upload-secure" role="note">
                  <strong>{lockedNotice.title}</strong>
                  <p>{lockedNotice.description}</p>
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
                  disabled={submittingKyc || submissionLocked}
                >
                  {submittingKyc ? t.btnSubmitting : t.btnSubmit}
                </button>
              </div>

              {submittingKyc && uploadStepLabel ? (
                <p className="kyc-upload-help" role="status" aria-live="polite">
                  {uploadStepLabel}
                </p>
              ) : null}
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
