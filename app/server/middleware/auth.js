/* Composable authorization & CSRF middleware */
import { HttpError } from '../utils/http.js';
import { safeEqualString, verifyPassword } from '../utils/crypto.js';
import { getSessionFromRequest } from '../services/session.service.js';
import { getActiveMembership } from '../services/route-guard.service.js';
import { getDb } from '../db/index.js';
import { computeAge } from '../utils/time-and-validation.js';
import { SECURITY } from '../config.js';

export function attachAuth(req) {
  const ctx = getSessionFromRequest(req);
  req.auth = ctx; // { session, user } | null
  return ctx;
}

export function requireAuth(req) {
  if (!req.auth) {
    throw new HttpError(401, 'SESSION_EXPIRED', 'Please sign in to continue.');
  }
  return req.auth;
}

export function requireCsrf(req) {
  const method = req.method;
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  if (!req.auth) return; // unauthenticated auth endpoints rely on SameSite + JSON Content-Type
  const token = req.headers['x-csrf-token'];
  if (!token || !safeEqualString(String(token), req.auth.session.csrfToken)) {
    throw new HttpError(403, 'CSRF_INVALID', 'Security token mismatch. Refresh the page and try again.');
  }
}

export function requireOnboarded(req) {
  const { user, session } = requireAuth(req);
  if (!user.emailVerified) {
    throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first.', { redirect: '/verify-email' });
  }
  if (!user.profileComplete) {
    throw new HttpError(403, 'PROFILE_INCOMPLETE', 'Please complete your profile first.', { redirect: '/complete-profile' });
  }
  const age = computeAge(user.dateOfBirth);
  if (age !== null && age < SECURITY.MIN_ADULT_AGE && user.guardianConsentStatus !== 'approved') {
    throw new HttpError(403, 'GUARDIAN_CONSENT_REQUIRED', 'Guardian consent is required before continuing.', { redirect: '/guardian-consent' });
  }
  return { user, session };
}

export function requireMessMember(req) {
  const { user, session } = requireOnboarded(req);
  const membership = getActiveMembership(user.id);
  if (!membership) {
    throw new HttpError(403, 'NO_ACTIVE_MESS', 'You are not an active member of any mess.', { redirect: '/hub' });
  }
  return { user, session, membership };
}

export function requireManager(req) {
  const ctx = requireMessMember(req);
  if (ctx.membership.role !== 'manager') {
    throw new HttpError(403, 'MANAGER_ONLY', 'Only the mess manager can perform this action.');
  }
  return ctx;
}

export function verifyStepUp(userId, reauthPassword) {
  const user = getDb().prepare('SELECT password_hash, passkey_credential_id FROM users WHERE id = ?').get(userId);
  if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'Account not found.');
  if (user.password_hash) {
    if (!reauthPassword || !verifyPassword(reauthPassword, user.password_hash)) {
      throw new HttpError(403, 'REAUTH_FAILED', 'Please confirm your account password to continue.');
    }
    return true;
  }
  // Google-only accounts pass an explicit confirmation keyword
  if (String(reauthPassword || '').trim().toUpperCase() !== 'CONFIRM') {
    throw new HttpError(403, 'REAUTH_FAILED', 'Type CONFIRM to verify this sensitive action.');
  }
  return true;
}
