/* Canonical Route Guard — single source of truth for page-tree section 0:
 * no session → /login
 * email unverified → /verify-email
 * profile incomplete → /complete-profile
 * under-18 guardian consent pending → /guardian-consent
 * active/leaving membership → /app/home
 * otherwise → /hub
 */
import { getDb } from '../db/index.js';
import { computeAge } from '../utils/time-and-validation.js';
import { SECURITY } from '../config.js';

export function getActiveMembership(userId) {
  return getDb().prepare(`
    SELECT m.*, ms.name AS mess_name, ms.unique_code AS mess_code, ms.status AS mess_status,
           ms.payment_number, ms.payment_method, ms.notice_days_before_leave,
           ms.seat_overlap_policy, ms.meal_cutoff_time
    FROM mess_memberships m
    JOIN messes ms ON ms.id = m.mess_id
    WHERE m.user_id = ? AND m.status IN ('active', 'leaving') AND ms.status = 'active'
    LIMIT 1
  `).get(userId) || null;
}

export function getLatestPendingOrNoticeMembership(userId) {
  return getDb().prepare(`
    SELECT m.*, ms.name AS mess_name, ms.unique_code AS mess_code
    FROM mess_memberships m
    JOIN messes ms ON ms.id = m.mess_id
    WHERE m.user_id = ? AND m.status IN ('pending', 'declined', 'expired', 'removed')
    ORDER BY m.updated_at DESC LIMIT 1
  `).get(userId) || null;
}

export function resolveNextRoute(user) {
  if (!user) return '/login';
  if (!user.emailVerified) return '/verify-email';
  if (!user.profileComplete || !user.phone || !user.dateOfBirth) return '/complete-profile';
  const age = computeAge(user.dateOfBirth);
  if (age !== null && age < SECURITY.MIN_ADULT_AGE && user.guardianConsentStatus !== 'approved') {
    return '/guardian-consent';
  }
  const membership = getActiveMembership(user.id);
  if (membership) return '/app/home';
  return '/hub';
}
