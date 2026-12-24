import { api, apiUrl } from '@/services/api';
import type { AuthUser, WorkspaceKey } from '@/lib/workspaces';

/**
 * Google sign-in for the portal. The browser keeps a one-time secret and sends
 * only its hash, so the code Google sign-in returns works in this tab alone.
 */
const PENDING_KEY = 'clingrow.googleSignIn';

type Pending = { verifier: string; workspace: WorkspaceKey; returnTo?: string };
export type GoogleReturn = { code?: string; error?: string };

const errorMessages: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled. You can try again.',
  expired: 'Google sign-in expired. Please try again.',
};

export function googleErrorMessage(error?: string) {
  return errorMessages[error ?? ''] ?? 'Google sign-in did not work. Please try again or use your password.';
}

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function googleSignInEnabled() {
  const { data } = await api.get<{ enabled?: boolean }>('/auth/google/status', { skipAuthRedirect: true });
  return data.enabled === true;
}

/** Leaves the portal for Google's account chooser. */
export async function startGoogleSignIn(context: Omit<Pending, 'verifier'>) {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...context, verifier } satisfies Pending));
  const query = new URLSearchParams({
    client: 'portal',
    challenge: base64Url(new Uint8Array(digest)),
    return_to: window.location.origin,
  });
  window.location.assign(`${apiUrl('/auth/google/start')}?${query.toString()}`);
}

/** Reads the result Google sign-in left in the address, if this is a return visit. */
export function readGoogleReturn(hash: string): GoogleReturn | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const code = params.get('google_code') ?? undefined;
  const error = params.get('google_error') ?? undefined;
  return code || error ? { code, error } : null;
}

export function takePendingGoogleSignIn(): Pending | null {
  const raw = sessionStorage.getItem(PENDING_KEY);
  sessionStorage.removeItem(PENDING_KEY);
  try {
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}

export async function finishGoogleSignIn(code: string, verifier: string) {
  const { data } = await api.post<{ token: string; user: AuthUser }>(
    '/auth/google/exchange',
    { code, verifier },
    { skipAuthRedirect: true },
  );
  return data;
}
