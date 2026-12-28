/* Profile, Mess History, Account Security, Notifications & Dev Outbox routes (Section 4) */
import { getDb, withTransaction } from '../db/index.js';
import { IS_PROD } from '../config.js';
import { hashPassword, randomId } from '../utils/crypto.js';
import { generateBase32Secret, verifyTotp, buildOtpAuthUri, computeTotp } from '../utils/totp.js';
import {
  nowIso, assertValidEmail, assertValidFullName, assertValidPhone,
} from '../utils/time-and-validation.js';
import { HttpError, sendJson, getClientIp } from '../utils/http.js';
import { requireAuth, requireOnboarded, verifyStepUp } from '../middleware/auth.js';
import { listActiveSessions, revokeSession, revokeAllUserSessions } from '../services/session.service.js';
import { issueLinkToken, verifyLinkToken } from '../services/code.service.js';
import { validateNewPassword, logAudit, queueEmail } from '../services/security.service.js';
import { getActiveMembership } from '../services/route-guard.service.js';

export function registerAccountRoutes(router) {
  // Profile Edit & Save (/onboarding/profile)
  router.post('/api/account/profile', (req, res, body) => {
    const { user } = requireAuth(req);
    const cleanText = (v, max) => String(v || '').replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

    const fullName = assertValidFullName(body.fullName);
    const phone = assertValidPhone(body.phone, { required: false, label: 'primary mobile number' });
    const altPhone = assertValidPhone(body.altPhone, { required: false, label: 'backup / WhatsApp number' });
    const address = cleanText(body.address, 200);
    const permanentAddress = cleanText(body.permanentAddress, 200);
    const bloodGroup = String(body.bloodGroup || '').trim().toUpperCase();
    const occupation = cleanText(body.occupation, 80);
    const emergencyContactName = cleanText(body.emergencyContactName, 80);
    const emergencyContactPhone = assertValidPhone(body.emergencyContactPhone, { required: false, label: 'emergency contact number' });
    const bio = cleanText(body.bio, 240);

    if (phone && emergencyContactPhone && emergencyContactPhone === phone) {
      throw new HttpError(400, 'EMERGENCY_SAME_AS_PRIMARY', 'Emergency contact number must be different from your primary mobile number.');
    }

    const ALLOWED_BLOOD = new Set(['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
    if (!ALLOWED_BLOOD.has(bloodGroup)) throw new HttpError(400, 'INVALID_BLOOD_GROUP', 'Choose a valid blood group.');

    getDb().prepare(`
      UPDATE users
      SET full_name = ?, phone = ?, alt_phone = ?, address = ?, permanent_address = ?,
          blood_group = ?, occupation = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
          bio = ?, updated_at = ?
      WHERE id = ?
    `).run(
      fullName,
      phone || null,
      altPhone || null,
      address || null,
      permanentAddress || null,
      bloodGroup || null,
      occupation || null,
      emergencyContactName || null,
      emergencyContactPhone || null,
      bio || null,
      nowIso(),
      user.id
    );
    logAudit({ actorUserId: user.id, action: 'profile.updated', targetType: 'user', targetId: user.id });
    sendJson(res, 200, { ok: true, fullName, phone });
  });

  // Email change (requires verification link on NEW email + security alert to OLD email)
  router.post('/api/account/email/request-change', (req, res, body) => {
    const { user } = requireOnboarded(req);
    const newEmail = assertValidEmail(body.newEmail);
    if (newEmail === user.email) throw new HttpError(400, 'SAME_EMAIL', 'New email must differ from your current email.');
    const taken = getDb().prepare('SELECT id FROM users WHERE email = ?').get(newEmail);
    if (taken) throw new HttpError(409, 'EMAIL_EXISTS', 'That email is already used by another account.');

    const info = issueLinkToken({
      userId: user.id,
      targetEmail: newEmail,
      purpose: 'change_email',
      linkPath: '/account/security',
      emailSubject: 'Confirm your new Isotope email',
      emailIntro: `Open the link below to move your Isotope account to ${newEmail}.`,
    });
    sendJson(res, 200, { ok: true, newEmail, ...info });
  });

  router.post('/api/account/email/confirm-change', (req, res, body) => {
    const { user } = requireOnboarded(req);
    const newEmail = assertValidEmail(body.newEmail);
    const token = String(body.token || '').trim();
    if (!token) throw new HttpError(400, 'LINK_INVALID', 'A valid confirmation link is required.');
    verifyLinkToken({ targetEmail: newEmail, purpose: 'change_email', token });

    const oldEmail = user.email;
    getDb().prepare('UPDATE users SET email = ?, email_verified = 1, updated_at = ? WHERE id = ?').run(newEmail, nowIso(), user.id);
    queueEmail({
      toEmail: oldEmail,
      subject: 'Security alert: your Isotope email was changed',
      bodyText: `Your account email was changed from ${oldEmail} to ${newEmail}. If you did not do this, contact support immediately.`,
    });
    logAudit({ actorUserId: user.id, action: 'account.email_changed', metadata: { from: oldEmail, to: newEmail }, ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, email: newEmail });
  });

  // Mess History (/account/mess-history — read-only, strictly owner-scoped!)
  router.get('/api/account/mess-history', (req, res) => {
    const { user } = requireOnboarded(req);
    const rows = getDb().prepare(`
      SELECT m.mess_id, ms.name AS mess_name, ms.unique_code, m.role, m.status, m.joined_at, m.updated_at,
             COALESCE((SELECT SUM(l.amount_paisa) FROM ledger_entries l WHERE l.mess_id = m.mess_id AND l.user_id = m.user_id AND l.payment_state != 'settled'), 0) AS balance_paisa
      FROM mess_memberships m
      JOIN messes ms ON ms.id = m.mess_id
      WHERE m.user_id = ? AND m.status IN ('left', 'removed', 'active', 'leaving')
      ORDER BY m.updated_at DESC
    `).all(user.id);
    sendJson(res, 200, { history: rows });
  });

  router.get('/api/account/mess-history/:messId', (req, res, _body, params) => {
    const { user } = requireOnboarded(req);
    const db = getDb();
    // Security rule: verify ownership! User can only read their own ledger rows.
    const membership = db.prepare(`
      SELECT m.*, ms.name AS mess_name, ms.unique_code, ms.status AS mess_status
      FROM mess_memberships m
      JOIN messes ms ON ms.id = m.mess_id
      WHERE m.mess_id = ? AND m.user_id = ?
      ORDER BY m.updated_at DESC LIMIT 1
    `).get(params.messId, user.id);
    if (!membership) throw new HttpError(404, 'HISTORY_NOT_FOUND', 'Mess history record not found.');

    const entries = db.prepare(`
      SELECT id, billing_month, category, title, amount_paisa, payment_state, payment_method,
             is_locked, dispute_note, dispute_status, created_at
      FROM ledger_entries
      WHERE mess_id = ? AND user_id = ?
      ORDER BY billing_month DESC, created_at DESC
    `).all(params.messId, user.id);

    sendJson(res, 200, { mess: membership, entries });
  });

  router.post('/api/account/mess-history/:messId/dispute', (req, res, body, params) => {
    const { user } = requireOnboarded(req);
    const entryId = String(body.entryId || '');
    const note = String(body.note || '').trim().slice(0, 280);
    if (note.length < 5) throw new HttpError(400, 'NOTE_TOO_SHORT', 'Describe why you are disputing this entry.');

    const resDb = getDb().prepare(`
      UPDATE ledger_entries SET dispute_note = ?, dispute_status = 'open', updated_at = ?
      WHERE id = ? AND mess_id = ? AND user_id = ?
    `).run(note, nowIso(), entryId, params.messId, user.id);
    if (resDb.changes === 0) throw new HttpError(404, 'ENTRY_NOT_FOUND', 'Ledger entry not found.');
    sendJson(res, 200, { ok: true });
  });

  // Account Security (/account/security)
  router.get('/api/account/security', (req, res) => {
    const { user, session } = requireAuth(req);
    const sessions = listActiveSessions(user.id, session.id);
    sendJson(res, 200, { user, sessions });
  });

  router.post('/api/account/security/password', (req, res, body) => {
    const { user, session } = requireAuth(req);
    if (user.hasPassword) verifyStepUp(user.id, body.currentPassword);
    const newPassword = String(body.newPassword || '');
    validateNewPassword(newPassword);
    getDb().prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(newPassword), nowIso(), user.id);
    revokeAllUserSessions(user.id, session.id);
    logAudit({ actorUserId: user.id, action: 'account.password_changed', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, message: 'Password updated. Other devices have been signed out.' });
  });

  router.post('/api/account/security/passkey', (req, res, body) => {
    const { user } = requireAuth(req);
    const enable = Boolean(body.enable);
    if (enable) {
      const label = String(body.label || 'This browser passkey').slice(0, 60);
      getDb().prepare('UPDATE users SET passkey_credential_id = ?, passkey_label = ?, updated_at = ? WHERE id = ?')
        .run(`pk_${randomId(16)}`, label, nowIso(), user.id);
      logAudit({ actorUserId: user.id, action: 'account.passkey_enabled' });
      return sendJson(res, 200, { ok: true, hasPasskey: true, passkeyLabel: label });
    }
    verifyStepUp(user.id, body.reauthPassword);
    getDb().prepare('UPDATE users SET passkey_credential_id = NULL, passkey_label = NULL, updated_at = ? WHERE id = ?').run(nowIso(), user.id);
    sendJson(res, 200, { ok: true, hasPasskey: false });
  });

  // Two-Factor Authentication (Google Authenticator / TOTP)
  router.post('/api/account/security/totp/setup', (req, res) => {
    const { user } = requireAuth(req);
    const secret = generateBase32Secret(20);
    getDb().prepare('UPDATE users SET totp_secret = ?, updated_at = ? WHERE id = ?').run(secret, nowIso(), user.id);
    const otpauthUri = buildOtpAuthUri({ issuer: 'Isotope', accountName: user.email, secretBase32: secret });
    const currentDemoCode = computeTotp(secret, Math.floor(Date.now() / 1000 / 30));
    sendJson(res, 200, { ok: true, secret, otpauthUri, currentDemoCode });
  });

  router.post('/api/account/security/totp/enable', (req, res, body) => {
    const { user } = requireAuth(req);
    const row = getDb().prepare('SELECT totp_secret FROM users WHERE id = ?').get(user.id);
    if (!row?.totp_secret) {
      throw new HttpError(400, 'TOTP_NOT_STARTED', 'Start Google Authenticator setup first.');
    }
    if (!verifyTotp(row.totp_secret, body.code)) {
      throw new HttpError(400, 'TOTP_INVALID', 'Incorrect 6-digit authenticator code. Try again.');
    }
    getDb().prepare('UPDATE users SET totp_enabled = 1, updated_at = ? WHERE id = ?').run(nowIso(), user.id);
    logAudit({ actorUserId: user.id, action: 'account.totp_enabled', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, hasTotp: true });
  });

  router.post('/api/account/security/totp/disable', (req, res, body) => {
    const { user } = requireAuth(req);
    verifyStepUp(user.id, body.reauthPassword);
    getDb().prepare('UPDATE users SET totp_enabled = 0, totp_secret = NULL, updated_at = ? WHERE id = ?').run(nowIso(), user.id);
    logAudit({ actorUserId: user.id, action: 'account.totp_disabled', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, hasTotp: false });
  });

  router.post('/api/account/security/google', (req, res, body) => {
    const { user } = requireAuth(req);
    verifyStepUp(user.id, body.reauthPassword);
    if (body.link) {
      const sub = `goog_${user.email}`;
      getDb().prepare('UPDATE users SET google_sub = ?, updated_at = ? WHERE id = ?').run(sub, nowIso(), user.id);
      return sendJson(res, 200, { ok: true, hasGoogle: true });
    }
    if (!user.hasPassword) throw new HttpError(400, 'NEED_PASSWORD_FIRST', 'Set a password before unlinking Google.');
    getDb().prepare('UPDATE users SET google_sub = NULL, updated_at = ? WHERE id = ?').run(nowIso(), user.id);
    sendJson(res, 200, { ok: true, hasGoogle: false });
  });

  router.post('/api/account/security/sessions/revoke-all', (req, res) => {
    const { user, session } = requireAuth(req);
    revokeAllUserSessions(user.id, session.id);
    sendJson(res, 200, { ok: true, message: 'Signed out of all other devices.' });
  });

  router.post('/api/account/security/sessions/:id/revoke', (req, res, _body, params) => {
    const { user } = requireAuth(req);
    getDb().prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?').run(nowIso(), params.id, user.id);
    sendJson(res, 200, { ok: true });
  });

  // Data Export (PDPA 2026 portability)
  router.get('/api/account/export', (req, res) => {
    const { user } = requireAuth(req);
    const db = getDb();
    const memberships = db.prepare('SELECT mess_id, role, room_label, status, joined_at, updated_at FROM mess_memberships WHERE user_id = ?').all(user.id);
    const ledger = db.prepare('SELECT mess_id, billing_month, category, title, amount_paisa, payment_state, created_at FROM ledger_entries WHERE user_id = ?').all(user.id);
    const meals = db.prepare('SELECT mess_id, meal_date, count FROM meals WHERE user_id = ?').all(user.id);
    sendJson(res, 200, {
      exportedAt: nowIso(),
      profile: { fullName: user.fullName, email: user.email, phone: user.phone, dateOfBirth: user.dateOfBirth },
      memberships,
      ledger,
      meals,
    });
  });

  // Account delete (blocked if still in an active/leaving mess!)
  router.post('/api/account/delete', (req, res, body) => {
    const { user, session } = requireAuth(req);
    if (getActiveMembership(user.id)) {
      throw new HttpError(400, 'LEAVE_MESS_FIRST', 'You must leave your active mess before deleting your account.');
    }
    verifyStepUp(user.id, body.reauthPassword);
    const now = nowIso();
    // Soft-delete preserves minimum ledger records for accounting/audit compliance
    withTransaction((tx) => {
      tx.prepare(`
        UPDATE users SET full_name = 'Deleted user', email = ?, phone = NULL,
          password_hash = NULL, google_sub = NULL, passkey_credential_id = NULL,
          deleted_at = ?, updated_at = ?
        WHERE id = ?
      `).run(`deleted_${user.id}@redacted.local`, now, now, user.id);
    });
    revokeAllUserSessions(user.id);
    logAudit({ actorUserId: user.id, action: 'account.deleted', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, nextRoute: '/login' }, { 'Set-Cookie': revokeSession(session.id) });
  });

  // Notifications (scoped: 'global' = company-only for Hub; 'mess' = company + current mess)
  router.get('/api/notifications', (req, res) => {
    const { user } = requireAuth(req);
    const db = getDb();
    const url = new URL(req.url, 'http://local');
    const scope = url.searchParams.get('scope') || 'mess';
    let rows;
    if (scope === 'global') {
      rows = db.prepare(`
        SELECT * FROM notifications
        WHERE user_id = ? AND mess_id IS NULL
        ORDER BY created_at DESC LIMIT 40
      `).all(user.id);
    } else {
      const active = getActiveMembership(user.id);
      rows = active
        ? db.prepare(`
            SELECT * FROM notifications
            WHERE user_id = ? AND (mess_id IS NULL OR mess_id = ?)
            ORDER BY created_at DESC LIMIT 40
          `).all(user.id, active.mess_id)
        : db.prepare(`
            SELECT * FROM notifications
            WHERE user_id = ? AND mess_id IS NULL
            ORDER BY created_at DESC LIMIT 40
          `).all(user.id);
    }
    sendJson(res, 200, { scope, notifications: rows });
  });

  router.post('/api/notifications/read-all', (req, res) => {
    const { user } = requireAuth(req);
    const db = getDb();
    const url = new URL(req.url, 'http://local');
    const scope = url.searchParams.get('scope') || 'mess';
    const now = nowIso();
    if (scope === 'global') {
      db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND mess_id IS NULL AND read_at IS NULL').run(now, user.id);
    } else {
      const active = getActiveMembership(user.id);
      if (active) {
        db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND (mess_id IS NULL OR mess_id = ?) AND read_at IS NULL').run(now, user.id, active.mess_id);
      } else {
        db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND mess_id IS NULL AND read_at IS NULL').run(now, user.id);
      }
    }
    sendJson(res, 200, { ok: true });
  });

  // Dev Email Outbox (strictly disabled in production so codes/links are inspectable locally during testing)
  router.get('/api/dev/outbox', (req, res) => {
    if (IS_PROD) throw new HttpError(404, 'NOT_FOUND', 'Not available in production.');
    const emails = getDb().prepare('SELECT * FROM dev_outbox_emails ORDER BY created_at DESC LIMIT 20').all();
    sendJson(res, 200, { emails });
  });
}
