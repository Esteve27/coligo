export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export const AUTH_CHANGED_EVENT = 'coligo-auth-changed';

export function normalizeToken(token: string) {
  return token.replace(/^Bearer\s+/i, '').trim();
}

export function getSavedToken() {
  if (typeof window === 'undefined') return '';

  return window.localStorage.getItem('coligo-admin-token') ?? '';
}

export function saveToken(token: string) {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem('coligo-admin-token', normalizeToken(token));
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function clearSavedToken() {
  if (typeof window === 'undefined') return;

  window.localStorage.removeItem('coligo-admin-token');
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export class AdminApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
  }
}

/**
 * Marqueurs présents uniquement dans une erreur Stripe **brute** (jamais dans
 * les messages métier ColiTrip propres). Défense en profondeur : le backend masque
 * déjà ces erreurs (PHASE 62) ; ceci protège tout chemin résiduel côté admin.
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

function extractApiErrorMessage(data: unknown, status: number) {
  if (typeof data === 'object' && data !== null && 'message' in data) {
    const message = (data as { message: unknown }).message;

    if (Array.isArray(message)) return message.join(', ');
    if (message) {
      const text = String(message);
      // Ne jamais afficher une erreur Stripe technique brute dans l'admin.
      if (looksLikeRawStripeError(text)) {
        return 'Une erreur est survenue lors de l’opération de paiement. Réessayez ou consultez les logs serveur.';
      }
      return text;
    }
  }

  return `Erreur API ${status}`;
}

export async function fetchAdminJson<T>(
  path: string,
  token: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
  },
): Promise<T> {
  const headers: HeadersInit = {
    Authorization: `Bearer ${normalizeToken(token)}`,
  };

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  const raw = await response.text();

  let data: unknown = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    throw new AdminApiError(
      extractApiErrorMessage(data, response.status),
      response.status,
    );
  }

  return data as T;
}

/**
 * Fichier prive (KYC) : GET authentifie renvoyant un Blob.
 * Aucun lien direct possible, le header Authorization est obligatoire.
 */
export async function fetchAdminFile(
  path: string,
  token: string,
): Promise<Blob> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${normalizeToken(token)}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const raw = await response.text();

    let data: unknown = null;

    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = raw;
    }

    throw new AdminApiError(
      extractApiErrorMessage(data, response.status),
      response.status,
    );
  }

  return response.blob();
}

export function formatMoney(value: number | string | undefined | null) {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat('fr-CA', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatDate(value?: string | null) {
  if (!value) return '—';

  return new Intl.DateTimeFormat('fr-CA', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}