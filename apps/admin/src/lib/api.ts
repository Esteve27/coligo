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
    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? Array.isArray((data as { message: unknown }).message)
          ? (data as { message: string[] }).message.join(', ')
          : String((data as { message: unknown }).message)
        : `Erreur API ${response.status}`;

    throw new Error(message);
  }

  return data as T;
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