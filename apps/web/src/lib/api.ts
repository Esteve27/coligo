export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export const USER_TOKEN_KEY = 'coligo-user-token';
export const USER_PROFILE_KEY = 'coligo-user-profile';
export const REFRESH_TOKEN_KEY = 'coligo-refresh-token';

export type UserRole = 'sender' | 'traveler';

export type UserAccountStatus =
  | 'active'
  | 'watchlist'
  | 'restricted'
  | 'suspended'
  | 'banned'
  | string;

export type RegisterPayload = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  // Modèle compte unique (PHASE 64-B) : l'inscription ne demande plus de
  // « type de compte ». Champ conservé optionnel pour compat ; le backend
  // applique « sender » par défaut. sender/traveler = rôles transactionnels,
  // pas des comptes séparés.
  role?: UserRole;
  country: string;
  city: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type AuthUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole | 'admin';
  phone?: string | null;
  country?: string;
  city?: string;
  trustScore?: number;
  trustLevel?: string;
  isKycVerified?: boolean;
  accountStatus?: UserAccountStatus;
  accountRestrictionReason?: string;
  accountModerationNote?: string;
  restrictedUntil?: string;
};

export type AuthResponse = {
  accessToken?: string;
  token?: string;
  access_token?: string;
  refreshToken?: string;
  user?: AuthUser;
};

export type KycUploadKind =
  | 'document_front'
  | 'document_back'
  | 'selfie_with_document';

export type KycUploadResponse = {
  fileId: string;
  kind: KycUploadKind;
  mimeType: string;
  sizeBytes: number;
};

export type ActionBlockedAction = {
  label: string;
  href: string;
  variant: 'primary' | 'secondary';
};

export type ActionBlockedInfo = {
  code: string;
  status?: UserAccountStatus;
  title: string;
  message: string;
  reason?: string;
  restrictedUntil?: string;
  action?: string;
  href?: string;
  primaryAction?: ActionBlockedAction;
  secondaryAction?: ActionBlockedAction;
  raw?: unknown;
};

export type AccountRestrictionInfo = ActionBlockedInfo;

type ApiErrorPayload = {
  statusCode?: number;
  code?: string;
  status?: UserAccountStatus;
  message?: string | string[];
  reason?: string;
  error?: string;
  restrictedUntil?: string;
  action?: string;
  kycUrl?: string;
};

export class ApiError extends Error {
  statusCode: number;
  code?: string;
  accountStatus?: UserAccountStatus;
  reason?: string;
  restrictedUntil?: string;
  action?: string;
  kycUrl?: string;
  payload?: unknown;

  constructor(
    message: string,
    options: {
      statusCode: number;
      code?: string;
      accountStatus?: UserAccountStatus;
      reason?: string;
      restrictedUntil?: string;
      action?: string;
      kycUrl?: string;
      payload?: unknown;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.accountStatus = options.accountStatus;
    this.reason = options.reason;
    this.restrictedUntil = options.restrictedUntil;
    this.action = options.action;
    this.kycUrl = options.kycUrl;
    this.payload = options.payload;
  }
}

export function normalizeToken(token: string) {
  return token.replace(/^Bearer\s+/i, '').trim();
}

export function extractToken(response: AuthResponse) {
  return response.accessToken ?? response.token ?? response.access_token ?? '';
}

export function saveUserSession(response: AuthResponse) {
  if (typeof window === 'undefined') return;

  const token = extractToken(response);
  const normalizedToken = token ? normalizeToken(token) : '';
  const user = ensureFrontendProfileRole(response.user ?? null, normalizedToken);

  if (user && !isFrontendUserProfile(user)) {
    clearUserSession();
    throw new Error(
      'Ce compte est réservé au back-office. Connecte-toi ici avec ton compte ColiTrip.',
    );
  }

  if (normalizedToken) {
    window.localStorage.setItem(USER_TOKEN_KEY, normalizedToken);
  }

  if (response.refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
  }

  if (user) {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
  }
}

export function getRefreshToken() {
  if (typeof window === 'undefined') return '';

  return window.localStorage.getItem(REFRESH_TOKEN_KEY) ?? '';
}

/**
 * Déconnexion propre : révoque le refresh token côté serveur puis vide la
 * session locale. Le nettoyage local a lieu même si l'appel réseau échoue.
 */
export async function logoutSession() {
  const refreshToken = getRefreshToken();

  if (refreshToken) {
    try {
      await apiJson('/auth/logout', {
        method: 'POST',
        body: { refreshToken },
      });
    } catch {
      // Déconnexion locale garantie quoi qu'il arrive.
    }
  }

  clearUserSession();
}

export function getUserToken() {
  if (typeof window === 'undefined') return '';

  return window.localStorage.getItem(USER_TOKEN_KEY) ?? '';
}

export function getUserProfile(): AuthUser | null {
  if (typeof window === 'undefined') return null;

  const raw = window.localStorage.getItem(USER_PROFILE_KEY);

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as AuthUser;
    const token = window.localStorage.getItem(USER_TOKEN_KEY) ?? '';
    const repaired = ensureFrontendProfileRole(parsed, token);

    if (repaired && repaired.role !== parsed.role) {
      window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(repaired));
    }

    return repaired;
  } catch {
    return null;
  }
}

export function updateStoredUserProfile(user: AuthUser) {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
}


function decodeJwtPayload(token: string): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null;

  const normalizedToken = normalizeToken(token);
  const [, payload] = normalizedToken.split('.');

  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const decoded = window.atob(padded);

    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getUserIdFromToken(token?: string) {
  if (!token) return '';

  const payload = decodeJwtPayload(token);
  const subject = payload?.sub;

  return typeof subject === 'string' ? subject : '';
}



export function normalizeUserRoleValue(role?: unknown): UserRole | 'admin' | null {
  const normalized = String(role ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  if (['sender', 'expediteur', 'shipper'].includes(normalized)) {
    return 'sender';
  }

  if (['traveler', 'traveller', 'voyageur', 'carrier'].includes(normalized)) {
    return 'traveler';
  }

  if (normalized === 'admin' || normalized === 'administrator') {
    return 'admin';
  }

  return null;
}

export function getUserRoleFromToken(token?: string): UserRole | 'admin' | null {
  if (!token) return null;

  const payload = decodeJwtPayload(token);

  return normalizeUserRoleValue(payload?.role);
}

export function resolveStoredFrontendRole(
  user?: AuthUser | null,
  token?: string,
): UserRole | null {
  const profileRole = normalizeUserRoleValue(user?.role);

  if (profileRole === 'sender' || profileRole === 'traveler') {
    return profileRole;
  }

  const tokenRole = getUserRoleFromToken(token ?? getUserToken());

  if (tokenRole === 'sender' || tokenRole === 'traveler') {
    return tokenRole;
  }

  return null;
}

export function ensureFrontendProfileRole(
  user?: AuthUser | null,
  token?: string,
): AuthUser | null {
  if (!user) return null;

  const role = resolveStoredFrontendRole(user, token);

  if (!role) return user;

  if (user.role === role) return user;

  return {
    ...user,
    role,
  };
}

export function isFrontendUserProfile(user?: AuthUser | null) {
  if (!user) return false;

  const role = normalizeUserRoleValue(user.role);

  return role === 'sender' || role === 'traveler';
}

export function isAdminLikeProfile(user?: AuthUser | null) {
  if (!user) return false;

  const role = String(user.role ?? '').toLowerCase();
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim().toLowerCase();

  return role === 'admin' || fullName === 'admin coligo';
}

function shouldAcceptFreshProfile(
  storedProfile: AuthUser | null,
  freshProfile: AuthUser | null,
) {
  if (!freshProfile?.id) return false;

  if (!isFrontendUserProfile(freshProfile)) {
    return false;
  }

  if (!storedProfile?.id) {
    return true;
  }

  if (freshProfile.id !== storedProfile.id) {
    return false;
  }

  if (!isAdminLikeProfile(storedProfile) && isAdminLikeProfile(freshProfile)) {
    return false;
  }

  return true;
}

function normalizeFreshUserProfile(payload: unknown): AuthUser | null {
  if (!payload || typeof payload !== 'object') return null;

  const direct = payload as Partial<AuthUser>;

  if (typeof direct.id === 'string') {
    return direct as AuthUser;
  }

  const wrapped = payload as {
    user?: unknown;
    data?: unknown;
    profile?: unknown;
    item?: unknown;
  };

  return (
    normalizeFreshUserProfile(wrapped.user) ??
    normalizeFreshUserProfile(wrapped.data) ??
    normalizeFreshUserProfile(wrapped.profile) ??
    normalizeFreshUserProfile(wrapped.item)
  );
}

export async function refreshUserProfileFromApi(token?: string): Promise<AuthUser | null> {
  const activeToken = token ?? getUserToken();
  const storedProfile = getUserProfile();
  const tokenUserId = getUserIdFromToken(activeToken);

  if (!activeToken) {
    return isFrontendUserProfile(storedProfile) ? storedProfile : null;
  }

  if (storedProfile?.id && tokenUserId && storedProfile.id !== tokenUserId) {
    clearUserSession();
    return null;
  }

  const lookupIds = Array.from(
    new Set([tokenUserId, storedProfile?.id].filter(Boolean) as string[]),
  );

  const endpoints = [
    '/users/me',
    '/auth/me',
    ...lookupIds.map((id) => `/users/${id}`),
  ];

  for (const endpoint of endpoints) {
    try {
      const payload = await apiJson<unknown>(endpoint, {
        method: 'GET',
        token: activeToken,
      });

      const freshProfile = normalizeFreshUserProfile(payload);
      const repairedFreshProfile = ensureFrontendProfileRole(freshProfile, activeToken);

      if (repairedFreshProfile && shouldAcceptFreshProfile(storedProfile, repairedFreshProfile)) {
        updateStoredUserProfile(repairedFreshProfile);
        return repairedFreshProfile;
      }
    } catch {
      // Try the next profile endpoint, then fall back to the local profile.
    }
  }

  return isFrontendUserProfile(storedProfile) ? storedProfile : null;
}

export function clearUserSession() {
  if (typeof window === 'undefined') return;

  window.localStorage.removeItem(USER_TOKEN_KEY);
  window.localStorage.removeItem(USER_PROFILE_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function isBlockedAccountStatus(status?: UserAccountStatus) {
  return ['restricted', 'suspended', 'banned'].includes(status ?? 'active');
}

export function isActionBlockedCode(code?: string) {
  if (!code) return false;

  return [
    'ACCOUNT_RESTRICTED',
    'ACCOUNT_SUSPENDED',
    'ACCOUNT_BANNED',
    'ACCOUNT_BLOCKED',
    'PARCEL_CREATE_BLOCKED',
    'PARCEL_MODIFICATION_BLOCKED',
    'TRIP_CREATE_BLOCKED',
    'TRIP_MODIFICATION_BLOCKED',
    'TRAVELER_KYC_REQUIRED',
    'TRAVELER_KYC_REQUIRED_FOR_PAYOUT',
    'BOOKING_CREATE_BLOCKED',
    'BOOKING_ACCEPT_BLOCKED',
    'DELIVERY_CONFIRMATION_BLOCKED',
    'PAYMENT_BLOCKED',
    'TRAVELER_PAYMENT_BLOCKED',
    'MESSAGE_SEND_BLOCKED',
    'DISPUTE_CREATE_BLOCKED',
  ].includes(code);
}

export function getAccountStatusLabel(status?: UserAccountStatus) {
  const labels: Record<string, string> = {
    active: 'Actif',
    watchlist: 'Sous surveillance',
    restricted: 'Restreint',
    suspended: 'Suspendu',
    banned: 'Banni',
  };

  return labels[status ?? 'active'] ?? status ?? 'Compte bloqué';
}

export function getAccountRestrictionTitle(status?: UserAccountStatus) {
  if (status === 'restricted') return 'Compte restreint';
  if (status === 'suspended') return 'Compte suspendu';
  if (status === 'banned') return 'Compte banni';

  return 'Action temporairement bloquée';
}

export function getAccountRestrictionDefaultMessage(status?: UserAccountStatus) {
  if (status === 'restricted') {
    return 'Votre compte est restreint. Certaines actions sont temporairement bloquées.';
  }

  if (status === 'suspended') {
    return 'Votre compte est suspendu. Vous ne pouvez pas effectuer cette action pour le moment.';
  }

  if (status === 'banned') {
    return 'Votre compte a été banni de ColiTrip. Vous ne pouvez plus utiliser les services sensibles de la plateforme.';
  }

  return 'Votre compte ne peut pas effectuer cette action pour le moment.';
}

export function getActionBlockedTitle(code?: string, status?: UserAccountStatus) {
  if (code === 'TRAVELER_KYC_REQUIRED') {
    return 'Vérification d’identité requise';
  }

  if (code === 'TRAVELER_KYC_REQUIRED_FOR_PAYOUT') {
    return 'KYC requis pour recevoir un paiement';
  }

  if (code === 'PAYMENT_BLOCKED') {
    return 'Paiement bloqué';
  }

  if (code === 'TRAVELER_PAYMENT_BLOCKED') {
    return 'Paiement voyageur bloqué';
  }

  if (code === 'MESSAGE_SEND_BLOCKED') {
    return 'Envoi de message bloqué';
  }

  if (code === 'DISPUTE_CREATE_BLOCKED') {
    return 'Ouverture de litige bloquée';
  }

  if (code === 'BOOKING_CREATE_BLOCKED') {
    return 'Réservation bloquée';
  }

  if (code === 'BOOKING_ACCEPT_BLOCKED') {
    return 'Acceptation bloquée';
  }

  if (code === 'TRIP_CREATE_BLOCKED') {
    return 'Publication de trajet bloquée';
  }

  if (code === 'PARCEL_CREATE_BLOCKED') {
    return 'Publication de colis bloquée';
  }

  return getAccountRestrictionTitle(status);
}

export function getActionBlockedPrimaryAction(
  info: Pick<ActionBlockedInfo, 'code' | 'action' | 'href'>,
): ActionBlockedAction {
  if (
    info.action === 'GO_TO_KYC' ||
    info.code === 'TRAVELER_KYC_REQUIRED' ||
    info.code === 'TRAVELER_KYC_REQUIRED_FOR_PAYOUT'
  ) {
    return {
      label: 'Vérifier mon identité',
      href: info.href ?? '/kyc',
      variant: 'primary',
    };
  }

  if (
    info.code === 'ACCOUNT_RESTRICTED' ||
    info.code === 'ACCOUNT_SUSPENDED' ||
    info.code === 'ACCOUNT_BANNED' ||
    info.code === 'ACCOUNT_BLOCKED'
  ) {
    return {
      label: 'Contacter le support',
      href: '/support',
      variant: 'primary',
    };
  }

  return {
    label: 'Voir mon espace',
    href: '/account',
    variant: 'primary',
  };
}

export function getActionBlockedSecondaryAction(
  info: Pick<ActionBlockedInfo, 'code' | 'action'>,
): ActionBlockedAction {
  if (
    info.action === 'GO_TO_KYC' ||
    info.code === 'TRAVELER_KYC_REQUIRED' ||
    info.code === 'TRAVELER_KYC_REQUIRED_FOR_PAYOUT'
  ) {
    return {
      label: 'Voir mon espace',
      href: '/account',
      variant: 'secondary',
    };
  }

  return {
    label: 'Retour aux réservations',
    href: '/bookings',
    variant: 'secondary',
  };
}

export function getActionBlockedFromUser(
  user?: AuthUser | null,
): ActionBlockedInfo | null {
  if (!user?.accountStatus || !isBlockedAccountStatus(user.accountStatus)) {
    return null;
  }

  const info: ActionBlockedInfo = {
    code: `ACCOUNT_${String(user.accountStatus).toUpperCase()}`,
    status: user.accountStatus,
    title: getAccountRestrictionTitle(user.accountStatus),
    message: getAccountRestrictionDefaultMessage(user.accountStatus),
    reason: user.accountRestrictionReason,
    restrictedUntil: user.restrictedUntil,
  };

  return {
    ...info,
    primaryAction: getActionBlockedPrimaryAction(info),
    secondaryAction: getActionBlockedSecondaryAction(info),
  };
}

export function getAccountRestrictionFromUser(
  user?: AuthUser | null,
): AccountRestrictionInfo | null {
  return getActionBlockedFromUser(user);
}

export function getActionBlockedFromError(error: unknown): ActionBlockedInfo | null {
  if (!(error instanceof ApiError)) return null;

  const status = error.accountStatus;
  const code = error.code;

  if (!isBlockedAccountStatus(status) && !isActionBlockedCode(code)) {
    return null;
  }

  const info: ActionBlockedInfo = {
    code: code ?? `ACCOUNT_${String(status ?? 'blocked').toUpperCase()}`,
    status,
    title: getActionBlockedTitle(code, status),
    message:
      error.message ||
      getAccountRestrictionDefaultMessage(status),
    reason: error.reason,
    restrictedUntil: error.restrictedUntil,
    action: error.action,
    href: error.kycUrl,
    raw: error.payload,
  };

  return {
    ...info,
    primaryAction: getActionBlockedPrimaryAction(info),
    secondaryAction: getActionBlockedSecondaryAction(info),
  };
}

export function getAccountRestrictionFromError(
  error: unknown,
): AccountRestrictionInfo | null {
  return getActionBlockedFromError(error);
}

/**
 * Marqueurs présents uniquement dans une erreur Stripe **brute** (jamais dans
 * les messages métier ColiTrip propres — ex. « Le paiement Stripe n'est pas encore
 * confirmé », « Aucun PaymentIntent Stripe… » ne contiennent aucun de ces
 * fragments techniques). Défense en profondeur : le backend masque déjà ces
 * erreurs (PHASE 62), ceci protège tout chemin résiduel non masqué.
 */
const RAW_STRIPE_ERROR_MARKERS = [
  'no such ',
  'checkout.session',
  'payment_intent',
  'stripeinvalidrequest',
  'stripeerror',
  'requestid',
  'request-id',
  'pi_',
  'cs_',
  'sk_',
  'whsec_',
];

function looksLikeRawStripeError(message: string): boolean {
  const normalized = message.toLowerCase();
  return RAW_STRIPE_ERROR_MARKERS.some((marker) => normalized.includes(marker));
}

export function getFriendlyApiErrorMessage(error: unknown, fallback: string) {
  const blocked = getActionBlockedFromError(error);

  if (blocked) {
    return blocked.message;
  }

  if (error instanceof Error) {
    // Ne jamais afficher une erreur Stripe technique brute au client.
    if (looksLikeRawStripeError(error.message)) {
      return fallback;
    }

    return error.message;
  }

  return fallback;
}

function extractErrorMessage(data: unknown, fallback: string) {
  if (typeof data === 'object' && data !== null && 'message' in data) {
    const message = (data as ApiErrorPayload).message;

    if (Array.isArray(message)) return message.join(', ');
    if (typeof message === 'string') return message;
  }

  if (typeof data === 'string' && data.trim()) return data;

  return fallback;
}

function extractApiErrorPayload(data: unknown): ApiErrorPayload {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {};
  }

  return data as ApiErrorPayload;
}

function buildAuthHeaders(token?: string) {
  const headers: Record<string, string> = {};

  if (!token) return headers;

  headers.Authorization = `Bearer ${normalizeToken(token)}`;

  const storedProfile = getUserProfile();

  if (storedProfile?.id) {
    headers['X-ColiTrip-User-Id'] = storedProfile.id;
  }

  if (storedProfile?.email) {
    headers['X-ColiTrip-User-Email'] = storedProfile.email;
  }

  return headers;
}

async function readApiResponse<T>(response: Response): Promise<T> {
  const raw = await response.text();

  let data: unknown = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    const payload = extractApiErrorPayload(data);
    const message = extractErrorMessage(data, `Erreur API ${response.status}`);

    throw new ApiError(message, {
      statusCode: response.status,
      code: payload.code,
      accountStatus: payload.status,
      reason: payload.reason,
      restrictedUntil: payload.restrictedUntil,
      action: payload.action,
      kycUrl: payload.kycUrl,
      payload: data,
    });
  }

  return data as T;
}

export async function apiJson<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string;
  },
): Promise<T> {
  const headers: Record<string, string> = buildAuthHeaders(options?.token);

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  return readApiResponse<T>(response);
}

/**
 * Envoi multipart : aucun Content-Type manuel, sinon la boundary generee par le
 * navigateur est perdue et le corps devient illisible cote backend.
 */
export async function apiUpload<T>(
  path: string,
  options: { body: FormData; token?: string },
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: buildAuthHeaders(options.token),
    body: options.body,
    cache: 'no-store',
  });

  return readApiResponse<T>(response);
}

export async function uploadKycFile(
  file: File,
  kind: KycUploadKind,
  token?: string,
): Promise<KycUploadResponse> {
  const formData = new FormData();

  formData.append('file', file);
  formData.append('kind', kind);

  return apiUpload<KycUploadResponse>('/kyc/uploads', {
    body: formData,
    token,
  });
}
