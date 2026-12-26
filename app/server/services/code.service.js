/* Unified verification code engine — DRY single implementation for:
 * email verification, password reset, email change, guardian consent, step-up verification.
 * Rules: 6 digits, 3 min expiry, single use, 5 wrong attempts invalidate,
 * 60s resend cooldown, max 5 codes/hour, new code invalidates previous active code.
 */
import { getDb } from '../db/index.js';
import { SECURITY } from '../config.js';
import { randomId, randomNumericCode, hashCode, safeEqualHex } from '../utils/crypto.js';
import { nowIso, addMsIso, normalizeEmail } from '../utils/time-and-validation.js';
import { HttpError } from '../utils/http.js';
import { queueEmail } from './security.service.js';

export function issueCode({ userId = null, targetEmail, purpose, emailSubject, emailIntro, expiryMs = SECURITY.CODE_EXPIRY_MS, isLinkToken = false, skipCooldown = false }) {
  const db = getDb();
  const email = normalizeEmail(targetEmail);
  const now = Date.now();
  const oneHourAgo = addMsIso(-60 * 60 * 1000, now);

  if (!skipCooldown) {
    // Max 5 codes per hour
    const recentCount = db.prepare(`
      SELECT COUNT(*) AS c FROM verification_codes
      WHERE target_email = ? AND purpose = ? AND created_at >= ?
    `).get(email, purpose, oneHourAgo).c;

    if (recentCount >= SECURITY.CODE_MAX_PER_HOUR) {
      throw new HttpError(429, 'CODE_HOURLY_LIMIT', 'You have already sent 5 codes this hour. Please try again after 1 hour.');
    }

    // 60s resend cooldown
    const latest = db.prepare(`
      SELECT created_at FROM verification_codes
      WHERE target_email = ? AND purpose = ?
      ORDER BY created_at DESC LIMIT 1
    `).get(email, purpose);

    if (latest) {
      const elapsed = now - new Date(latest.created_at).getTime();
      if (elapsed < SECURITY.CODE_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((SECURITY.CODE_RESEND_COOLDOWN_MS - elapsed) / 1000);
        throw new HttpError(429, 'CODE_COOLDOWN', `Please wait ${waitSec} seconds before requesting another code.`, { retryAfterSec: waitSec });
      }
    }
  }

  // Invalidate all prior active codes for the same target + purpose
  db.prepare(`
    UPDATE verification_codes
    SET invalidated_at = ?
    WHERE target_email = ? AND purpose = ? AND used_at IS NULL AND invalidated_at IS NULL
  `).run(nowIso(), email, purpose);

  const rawSecret = isLinkToken ? randomId(24) : randomNumericCode(SECURITY.CODE_LENGTH);
  const salt = randomId(16);
  const digest = hashCode(rawSecret, salt);
  const expiresAt = addMsIso(expiryMs, now);

  db.prepare(`
    INSERT INTO verification_codes (id, user_id, target_email, purpose, code_salt, code_hash, attempts, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(randomId(12), userId, email, purpose, salt, digest, expiresAt, nowIso());

  const preview = isLinkToken ? `/guardian-consent?token=${rawSecret}&email=${encodeURIComponent(email)}` : rawSecret;
  queueEmail({
    toEmail: email,
    subject: emailSubject,
    preview,
    bodyText: `${emailIntro}\n\n${isLinkToken ? `Consent link: ${preview}` : `Code: ${rawSecret}`}\n\nValid for ${isLinkToken ? '24 hours' : '3 minutes'}. If you did not request this, ignore this email. Check your spam folder if it arrives late.`,
  });

  return { expiresAt, resendAfterSec: Math.ceil(SECURITY.CODE_RESEND_COOLDOWN_MS / 1000), devToken: isLinkToken ? rawSecret : undefined };
}

export function verifyCode({ targetEmail, purpose, submittedCode }) {
  const db = getDb();
  const email = normalizeEmail(targetEmail);
  const now = nowIso();

  const row = db.prepare(`
    SELECT * FROM verification_codes
    WHERE target_email = ? AND purpose = ? AND used_at IS NULL AND invalidated_at IS NULL
    ORDER BY created_at DESC LIMIT 1
  `).get(email, purpose);

  if (!row) {
    throw new HttpError(400, 'CODE_INVALID', 'Invalid or expired code. Request a new one.');
  }

  if (row.expires_at < now) {
    db.prepare('UPDATE verification_codes SET invalidated_at = ? WHERE id = ?').run(now, row.id);
    throw new HttpError(400, 'CODE_EXPIRED', 'This code has expired (3 min limit). Request a new code.');
  }

  const expected = hashCode(String(submittedCode || '').trim(), row.code_salt);
  if (!safeEqualHex(expected, row.code_hash)) {
    const nextAttempts = row.attempts + 1;
    if (nextAttempts >= SECURITY.CODE_MAX_ATTEMPTS) {
      db.prepare('UPDATE verification_codes SET attempts = ?, invalidated_at = ? WHERE id = ?').run(nextAttempts, now, row.id);
      throw new HttpError(400, 'CODE_LOCKED', 'Too many wrong attempts (5). This code is invalidated — request a new one.');
    }
    db.prepare('UPDATE verification_codes SET attempts = ? WHERE id = ?').run(nextAttempts, row.id);
    const remaining = SECURITY.CODE_MAX_ATTEMPTS - nextAttempts;
    throw new HttpError(400, 'CODE_MISMATCH', `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`, { remainingAttempts: remaining });
  }

  // Mark single-use consumed
  db.prepare('UPDATE verification_codes SET used_at = ? WHERE id = ?').run(now, row.id);
  return row;
}

export function getActiveCodeStatus(targetEmail, purpose) {
  const db = getDb();
  const email = normalizeEmail(targetEmail);
  const row = db.prepare(`
    SELECT created_at, expires_at, attempts, used_at, invalidated_at
    FROM verification_codes
    WHERE target_email = ? AND purpose = ?
    ORDER BY created_at DESC LIMIT 1
  `).get(email, purpose);

  if (!row) return { hasActive: false, resendInSec: 0, expiresAt: null, attemptsLeft: SECURITY.CODE_MAX_ATTEMPTS };
  const now = Date.now();
  const resendInSec = Math.max(0, Math.ceil((SECURITY.CODE_RESEND_COOLDOWN_MS - (now - new Date(row.created_at).getTime())) / 1000));
  const isActive = !row.used_at && !row.invalidated_at && new Date(row.expires_at).getTime() > now;
  return {
    hasActive: isActive,
    expiresAt: isActive ? row.expires_at : null,
    resendInSec,
    attemptsLeft: isActive ? Math.max(0, SECURITY.CODE_MAX_ATTEMPTS - row.attempts) : SECURITY.CODE_MAX_ATTEMPTS,
  };
}
