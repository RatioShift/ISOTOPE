/* Central API client — credentials: 'same-origin' (HttpOnly cookie), automatic X-CSRF-Token */
export const state = {
  user: null,
  csrfToken: null,
  membership: null,
  nextRoute: '/login',
  offlineMode: false, // toggleable demo offline switch + real navigator.onLine
  lastCreatedMess: null,
  pendingResetEmail: '',
  pendingResetExpiresAt: null,
  pendingResetResendSec: 60,
  pendingResetToken: '',
  pendingResetMethods: { passkey: false, totp: false },
  signupDraft: null,
  features: { demoMode: false, realGoogleAuth: false },
};

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export async function api(path, { method = 'GET', body = undefined } = {}) {
  if (!navigator.onLine) {
    throw new ApiError(0, 'OFFLINE', 'You are offline. Check your connection and try again.');
  }
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.csrfToken && method !== 'GET' && method !== 'HEAD') {
    headers['X-CSRF-Token'] = state.csrfToken;
  }

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'OFFLINE', 'Could not reach the server. Check your connection.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data.error || {};
    throw new ApiError(res.status, err.code || 'SERVER_ERROR', err.message || 'Something went wrong.', err);
  }
  return data;
}

export async function refreshSession() {
  try {
    const res = await api('/api/auth/me');
    if (res.features) state.features = res.features;
    if (res.authenticated) {
      state.user = res.user;
      state.csrfToken = res.csrfToken;
      state.membership = res.membership;
      state.nextRoute = res.nextRoute;
    } else {
      state.user = null;
      state.csrfToken = null;
      state.membership = null;
      state.nextRoute = '/login';
    }
    return res;
  } catch (err) {
    if (err.code === 'OFFLINE') return { offline: true };
    return { authenticated: false, nextRoute: '/login' };
  }
}

export function clearLocalAuthState() {
  state.user = null;
  state.csrfToken = null;
  state.membership = null;
  state.nextRoute = '/login';
  state.signupDraft = null;
  state.pendingResetEmail = '';
  state.pendingResetToken = '';
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'LOGOUT' });
  }
}
