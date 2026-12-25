/**
 * Thin client for the Fastify API. The browser never talks to the database:
 * every call goes through the API tier, with the HttpOnly session cookie.
 */
// On the server, prefer the private in-cluster address (never leaves the network).
const API_URL =
  (typeof window === 'undefined' ? process.env.INTERNAL_API_URL : undefined) ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:4000';

// Server-side only: lets catalog reads from this server skip the API's per-IP
// limit (every shopper's page render comes from the same IP). Never public.
const INTERNAL_TOKEN = typeof window === 'undefined' ? process.env.INTERNAL_API_TOKEN : undefined;

/** Absolute URL of an API path, e.g. for a plain download link. */
export const apiUrl = (path: string) => `${API_URL}${path}`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** The full error body, e.g. `variantId` for OUT_OF_STOCK. */
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      accept: 'application/json',
      // A form sets its own type, with the boundary.
      ...(init.body && !(init.body instanceof FormData)
        ? { 'content-type': 'application/json' }
        : {}),
      ...(INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : {}),
      ...init.headers,
    },
  });
  const body = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.code ?? 'UNKNOWN',
      body?.message ?? res.statusText,
      body ?? {},
    );
  }
  return body as T;
}

/** True when an admin save was refused because someone saved a newer version first. */
export const isStaleEdit = (err: unknown) => err instanceof ApiError && err.code === 'STALE_EDIT';
