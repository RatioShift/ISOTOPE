/* Unified Link-Token Engine (replaces all 6-digit email OTPs):
 * Used for: email verification links, password reset links, email change links, guardian consent links, step-up tokens.
 * Security rules: crypto-random token, HMAC-SHA256 stored hash, single-use, 60s resend cooldown,
 * max 5 links/hour, new link invalidates prior active links.
 */
import { getDb } from '../db/index.js';
import { SECURITY } from '../config.js';
import { randomId, hashCode, safeEqualHex } from '../utils/crypto.js';
import { nowIso, addMsIso, normalizeEmail } from '../utils/time-and-validation.js';
import { HttpError } from '../utils/http.js';
import { queueEmail } from './security.service.js';

const LINK_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes for email action links

export function issueLinkToken({
  userId = null,
  targetEmail,
  purpose,
  linkPath = null,
  emailSubject,
  emailIntro,
  expiryMs = LINK_EXPIRY_MS,
  skipCooldown = false,
}) {
  const db = getDb();
  const email = normalizeEmail(targetEmail);
  const now = Date.now();
  const oneHourAgo = addMsIso(-60 * 60 * 1000, now);

  if (!skipCooldown) {
    const recentCount = db.prepare(`
      SELECT COUNT(*) AS c FROM verification_codes
      WHERE target_email = ? AND purpose = ? AND created_at >= ?
    `).get(email, purpose, oneHourAgo).c;

    if (recentCount >= SECURITY.CODE_MAX_PER_HOUR) {
      throw new HttpError(429, 'LINK_HOURLY_LIMIT', 'You have already sent 5 links this hour. Please try again after 1 hour.');
    }

    const latest = db.prepare(`
      SELECT created_at FROM verification_codes
      WHERE target_email = ? AND purpose = ?
      ORDER BY created_at DESC LIMIT 1
    `).get(email, purpose);

    if (latest) {
      const elapsed = now - new Date(latest.created_at).getTime();
      if (elapsed < SECURITY.CODE_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((SECURITY.CODE_RESEND_COOLDOWN_MS - elapsed) / 1000);
        throw new HttpError(429, 'LINK_COOLDOWN', `Please wait ${waitSec} seconds before requesting another link.`, { retryAfterSec: waitSec });
      }
    }
  }

  db.prepare(`
    UPDATE verification_codes
    SET invalidated_at = ?
    WHERE target_email = ? AND purpose = ? AND used_at IS NULL AND invalidated_at IS NULL
  `).run(nowIso(), email, purpose);

  const rawToken = randomId(24);
  const salt = randomId(16);
  const digest = hashCode(rawToken, salt);
  const expiresAt = addMsIso(expiryMs, now);

  db.prepare(`
    INSERT INTO verification_codes (id, user_id, target_email, purpose, code_salt, code_hash, attempts, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(randomId(12), userId, email, purpose, salt, digest, expiresAt, nowIso());

  const fullLink = linkPath
    ? `${linkPath}${linkPath.includes('?') ? '&' : '?'}token=${rawToken}&email=${encodeURIComponent(email)}`
    : null;

  if (emailSubject && fullLink) {
    queueEmail({
      toEmail: email,
      subject: emailSubject,
      preview: fullLink,
      bodyText: `${emailIntro}\n\nOpen this link to continue:\n${fullLink}\n\nValid for ${Math.round(expiryMs / 60000)} minutes. If you did not request this, ignore this email.`,
    });
  }

  return {
    expiresAt,
    resendAfterSec: Math.ceil(SECURITY.CODE_RESEND_COOLDOWN_MS / 1000),
    devToken: rawToken,
    devLink: fullLink,
  };
}

export function verifyLinkToken({ targetEmail, purpose, token }) {
  const db = getDb();
  const email = normalizeEmail(targetEmail);
  const now = nowIso();

  const row = db.prepare(`
    SELECT * FROM verification_codes
    WHERE target_email = ? AND purpose = ? AND used_at IS NULL AND invalidated_at IS NULL
    ORDER BY created_at DESC LIMIT 1
  `).get(email, purpose);

  if (!row) {
    throw new HttpError(400, 'LINK_INVALID', 'This verification link is invalid or already used. Request a new one.');
  }

  if (row.expires_at < now) {
    db.prepare('UPDATE verification_codes SET invalidated_at = ? WHERE id = ?').run(now, row.id);
    throw new HttpError(400, 'LINK_EXPIRED', 'This link has expired. Request a new link.');
  }

  const expected = hashCode(String(token || '').trim(), row.code_salt);
  if (!safeEqualHex(expected, row.code_hash)) {
    throw new HttpError(400, 'LINK_INVALID', 'This verification link is invalid. Request a new one.');
  }

  db.prepare('UPDATE verification_codes SET used_at = ? WHERE id = ?').run(now, row.id);
  return row;
}
