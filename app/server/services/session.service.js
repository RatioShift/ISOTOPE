/* Session service: HttpOnly cookie backed by SQLite (raw token hashed with SHA-256).
 * Rules: 14 days idle, 30 days absolute, new session ID on every login, revoke single or all.
 */
import { getDb } from '../db/index.js';
import { SECURITY } from '../config.js';
import { randomId, sha256 } from '../utils/crypto.js';
import { nowIso, addMsIso } from '../utils/time-and-validation.js';
import { buildCookie, clearCookie, parseCookies } from '../utils/http.js';

export function createSession(userId, req) {
  const db = getDb();
  const rawToken = randomId(32);
  const sessionId = sha256(rawToken);
  const csrfToken = randomId(24);
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const idleExpiresAt = addMsIso(SECURITY.SESSION_IDLE_MS, now);
  const absExpiresAt = addMsIso(SECURITY.SESSION_ABS_MS, now);

  db.prepare(`
    INSERT INTO sessions (id, user_id, csrf_token, user_agent, ip_address, created_at, last_active_at, idle_expires_at, abs_expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sessionId,
    userId,
    csrfToken,
    String(req.headers['user-agent'] || 'Browser').slice(0, 200),
    String(req.socket?.remoteAddress || 'unknown').slice(0, 64),
    createdAt,
    createdAt,
    idleExpiresAt,
    absExpiresAt
  );

  const cookie = buildCookie(SECURITY.SESSION_COOKIE, rawToken, {
    maxAgeSec: Math.floor(SECURITY.SESSION_ABS_MS / 1000),
    httpOnly: true,
    sameSite: 'Lax',
  });

  return { sessionId, csrfToken, cookie };
}

export function getSessionFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const rawToken = cookies[SECURITY.SESSION_COOKIE];
  if (!rawToken) return null;

  const sessionId = sha256(rawToken);
  const db = getDb();
  const row = db.prepare(`
    SELECT s.*, u.id AS u_id, u.full_name, u.email, u.email_verified, u.phone, u.alt_phone, u.phone_verified,
           u.date_of_birth, u.address, u.permanent_address, u.blood_group, u.occupation,
           u.emergency_contact_name, u.emergency_contact_phone, u.bio, u.photo_url,
           u.profile_complete, u.guardian_email, u.guardian_consent_status,
           u.google_sub, u.passkey_credential_id, u.passkey_label, u.totp_enabled, u.deleted_at,
           (u.password_hash IS NOT NULL) AS has_password
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = ?
  `).get(sessionId);

  if (!row || row.revoked_at || row.deleted_at) return null;
  const now = Date.now();
  if (new Date(row.idle_expires_at).getTime() <= now || new Date(row.abs_expires_at).getTime() <= now) {
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(nowIso(), sessionId);
    return null;
  }

  // Sliding idle expiration (capped at absolute expiration)
  const newIdle = Math.min(now + SECURITY.SESSION_IDLE_MS, new Date(row.abs_expires_at).getTime());
  db.prepare('UPDATE sessions SET last_active_at = ?, idle_expires_at = ? WHERE id = ?')
    .run(nowIso(), new Date(newIdle).toISOString(), sessionId);

  return {
    session: {
      id: row.id,
      csrfToken: row.csrf_token,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      createdAt: row.created_at,
      lastActiveAt: row.last_active_at,
      absExpiresAt: row.abs_expires_at,
    },
    user: {
      id: row.u_id,
      fullName: row.full_name,
      email: row.email,
      emailVerified: Boolean(row.email_verified),
      phone: row.phone || '',
      altPhone: row.alt_phone || '',
      phoneVerified: Boolean(row.phone_verified),
      dateOfBirth: row.date_of_birth || '',
      address: row.address || '',
      permanentAddress: row.permanent_address || '',
      bloodGroup: row.blood_group || '',
      occupation: row.occupation || '',
      emergencyContactName: row.emergency_contact_name || '',
      emergencyContactPhone: row.emergency_contact_phone || '',
      bio: row.bio || '',
      photoUrl: row.photo_url || '',
      profileComplete: Boolean(row.profile_complete),
      guardianEmail: row.guardian_email || '',
      guardianConsentStatus: row.guardian_consent_status,
      hasGoogle: Boolean(row.google_sub),
      hasPasskey: Boolean(row.passkey_credential_id),
      passkeyLabel: row.passkey_label || '',
      hasTotp: Boolean(row.totp_enabled),
      hasPassword: Boolean(row.has_password),
    },
  };
}

export function revokeSession(sessionId) {
  getDb().prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(nowIso(), sessionId);
  return clearCookie(SECURITY.SESSION_COOKIE);
}

export function revokeAllUserSessions(userId, exceptSessionId = null) {
  if (exceptSessionId) {
    getDb().prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL')
      .run(nowIso(), userId, exceptSessionId);
  } else {
    getDb().prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
      .run(nowIso(), userId);
  }
}

export function listActiveSessions(userId, currentSessionId) {
  const now = nowIso();
  return getDb().prepare(`
    SELECT id, user_agent, ip_address, created_at, last_active_at, abs_expires_at
    FROM sessions
    WHERE user_id = ? AND revoked_at IS NULL AND idle_expires_at > ? AND abs_expires_at > ?
    ORDER BY last_active_at DESC
  `).all(userId, now, now).map((s) => ({
    id: s.id,
    shortId: s.id.slice(0, 8),
    userAgent: s.user_agent,
    ipAddress: s.ip_address,
    createdAt: s.created_at,
    lastActiveAt: s.last_active_at,
    absExpiresAt: s.abs_expires_at,
    isCurrent: s.id === currentSessionId,
  }));
}
