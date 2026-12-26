/* Security service: rate limiting, audit logging, password policy, notifications, dev outbox, housekeeping */
import { getDb } from '../db/index.js';
import { SECURITY, COMMON_WEAK_PASSWORDS, IS_PROD } from '../config.js';
import { randomId } from '../utils/crypto.js';
import { nowIso, addMsIso } from '../utils/time-and-validation.js';
import { HttpError } from '../utils/http.js';

export function checkRateLimit(key, { max = 10, windowMs = 15 * 60 * 1000, blockMs = 15 * 60 * 1000 } = {}) {
  const db = getDb();
  const now = Date.now();
  const row = db.prepare('SELECT * FROM rate_limits WHERE key = ?').get(key);

  if (row?.blocked_until && new Date(row.blocked_until).getTime() > now) {
    const retryAfterSec = Math.ceil((new Date(row.blocked_until).getTime() - now) / 1000);
    const waitMin = Math.ceil(retryAfterSec / 60);
    throw new HttpError(
      429,
      'TOO_MANY_ATTEMPTS',
      `Too many attempts. Please wait ${waitMin} minute${waitMin === 1 ? '' : 's'} before trying again.`,
      { retryAfterSec }
    );
  }

  if (!row || now - new Date(row.window_start).getTime() > windowMs) {
    db.prepare(`
      INSERT INTO rate_limits (key, count, window_start, blocked_until)
      VALUES (?, 1, ?, NULL)
      ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start, blocked_until = NULL
    `).run(key, nowIso());
    return;
  }

  const next = row.count + 1;
  if (next > max) {
    const blockedUntil = addMsIso(blockMs, now);
    db.prepare('UPDATE rate_limits SET count = ?, blocked_until = ? WHERE key = ?').run(next, blockedUntil, key);
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Please wait before trying again.', {
      retryAfterSec: Math.ceil(blockMs / 1000),
    });
  }
  db.prepare('UPDATE rate_limits SET count = ? WHERE key = ?').run(next, key);
}

export function resetRateLimit(key) {
  getDb().prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
}

export function validateNewPassword(password) {
  if (typeof password !== 'string') {
    throw new HttpError(400, 'WEAK_PASSWORD', 'Please enter a password.');
  }
  if (password.length < SECURITY.PASSWORD_MIN_LEN) {
    throw new HttpError(
      400,
      'PASSWORD_TOO_SHORT',
      `Use at least ${SECURITY.PASSWORD_MIN_LEN} characters with a mix of letters and numbers or symbols.`
    );
  }
  if (password.length > SECURITY.PASSWORD_MAX_LEN) {
    throw new HttpError(400, 'PASSWORD_TOO_LONG', `Password must be ${SECURITY.PASSWORD_MAX_LEN} characters or fewer.`);
  }
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigitOrSymbol = /[^A-Za-z\s]/.test(password);
  if (!hasLetter || !hasDigitOrSymbol) {
    throw new HttpError(
      400,
      'PASSWORD_NOT_MIXED',
      'Include a mix of letters and at least one number or symbol (e.g. Dhaka@26).'
    );
  }
  const compact = password.toLowerCase().replace(/[\s_-]/g, '');
  if (COMMON_WEAK_PASSWORDS.has(compact) || COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    throw new HttpError(400, 'PASSWORD_BREACHED', 'That password is too common. Choose a stronger mix.');
  }
  if (/^(.)\1+$/.test(password)) {
    throw new HttpError(400, 'PASSWORD_REPETITIVE', 'Avoid repeating the same character.');
  }
}

export function logAudit({ messId = null, actorUserId = null, action, targetType = null, targetId = null, metadata = null, ipAddress = null }) {
  getDb().prepare(`
    INSERT INTO audit_logs (id, mess_id, actor_user_id, action, target_type, target_id, metadata_json, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    randomId(12),
    messId,
    actorUserId,
    action,
    targetType,
    targetId,
    metadata ? JSON.stringify(metadata) : null,
    ipAddress,
    nowIso()
  );
}

export function notifyUser({ userId, messId = null, type, title, body, linkPath = null, alsoEmail = false, emailPreview = null }) {
  const db = getDb();
  db.prepare(`
    INSERT INTO notifications (id, user_id, mess_id, type, title, body, link_path, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(randomId(12), userId, messId, type, title, body, linkPath, nowIso());

  if (alsoEmail) {
    const user = db.prepare('SELECT email FROM users WHERE id = ?').get(userId);
    if (user?.email) {
      queueEmail({ toEmail: user.email, subject: title, bodyText: body, preview: emailPreview });
    }
  }
}

function buildIsotopeEmailHtml({ subject, bodyText, preview }) {
  const escHtml = (s) => String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeBody = escHtml(bodyText).replace(/\n/g, '<br>');
  const isSixDigit = preview && /^\d{6}$/.test(String(preview));
  const codeBlock = isSixDigit
    ? `<div style="margin:20px 0;padding:18px;border-radius:12px;background:#F2F4F6;border:1px solid #E1E3E6;text-align:center;">
         <div style="font-size:12px;color:#5D646D;margin-bottom:6px;">Your 6-digit verification code</div>
         <div style="font-size:32px;font-weight:700;letter-spacing:6px;color:#141F2C;font-variant-numeric:tabular-nums;">${escHtml(preview)}</div>
       </div>`
    : '';
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#F2F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#131A24;">
  <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #E1E3E6;overflow:hidden;">
    <div style="height:4px;background:linear-gradient(90deg,#EDB345 0%,#B350AC 33%,#193BA1 66%,#01635B 100%);"></div>
    <div style="padding:24px;">
      <div style="font-size:18px;font-weight:700;color:#141F2C;margin-bottom:16px;">Is<span style="font-weight:200;">o</span>t<span style="font-weight:700;">o</span>pe</div>
      <h2 style="margin:0 0 12px;font-size:18px;color:#131A24;">${escHtml(subject)}</h2>
      ${codeBlock}
      <p style="margin:0;font-size:14px;line-height:1.6;color:#3D444E;">${safeBody}</p>
    </div>
    <div style="padding:14px 24px;background:#FDFDFE;border-top:1px solid #E7E9EB;font-size:12px;color:#5D646D;">
      Isotope Shared-Mess Accounting · Asia/Dhaka
    </div>
  </div>
</body></html>`;
}

export async function queueEmail({ toEmail, subject, bodyText, preview = null }) {
  const resendKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM || 'Isotope <onboarding@resend.dev>';

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [toEmail],
          subject,
          text: bodyText,
          html: buildIsotopeEmailHtml({ subject, bodyText, preview }),
        }),
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => '');
        console.error('[email-error]', res.status, msg.slice(0, 180));
      }
    } catch (err) {
      console.error('[email-error]', err?.message || 'Failed to send email');
    }
  } else if (IS_PROD) {
    console.warn('[email-warning] RESEND_API_KEY is not set; server email skipped for', toEmail);
  }

  if (!IS_PROD) {
    getDb().prepare(`
      INSERT INTO dev_outbox_emails (id, to_email, subject, preview_code_or_link, body_text, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomId(10), toEmail, subject, preview, bodyText, nowIso());
  }
}

export function runHousekeeping() {
  const db = getDb();
  const now = nowIso();
  const unverifiedCutoff = addMsIso(-SECURITY.UNVERIFIED_PURGE_MS);
  const pendingCutoff = addMsIso(-SECURITY.PENDING_EXPIRE_MS);

  // 1. Purge unverified accounts older than 24h (security rule)
  db.prepare(`
    DELETE FROM users
    WHERE email_verified = 0 AND created_at < ? AND deleted_at IS NULL
  `).run(unverifiedCutoff);

  // 2. Expire pending join requests older than 7 days
  const expired = db.prepare(`
    SELECT id, user_id, mess_id FROM mess_memberships
    WHERE status = 'pending' AND created_at < ?
  `).all(pendingCutoff);
  for (const row of expired) {
    db.prepare(`UPDATE mess_memberships SET status = 'expired', updated_at = ? WHERE id = ?`).run(now, row.id);
    notifyUser({
      userId: row.user_id,
      messId: row.mess_id,
      type: 'join_expired',
      title: 'Join request expired',
      body: 'Your mess join request expired after 7 days without a response. You can request again anytime.',
      linkPath: '/hub',
      alsoEmail: true,
    });
  }

  // 3. Process Leave auto-release (72h after request, NEVER before chosen last_day)
  const dueLeaves = db.prepare(`
    SELECT * FROM leave_requests
    WHERE status = 'pending' AND auto_release_at <= ?
  `).all(now);
  for (const lr of dueLeaves) {
    // Atomic conditional update so approval & auto-release can never double-release
    const res = db.prepare(`
      UPDATE leave_requests
      SET status = 'auto_released', decided_at = ?, updated_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(now, now, lr.id);
    if (res.changes > 0) {
      db.prepare(`
        UPDATE mess_memberships
        SET status = 'left', updated_at = ?
        WHERE id = ? AND status IN ('active', 'leaving')
      `).run(now, lr.membership_id);
      notifyUser({
        userId: lr.user_id,
        messId: lr.mess_id,
        type: 'leave_auto_released',
        title: 'You have been released from the mess',
        body: `Your leave request auto-released after 72 hours. Any balance remains in your Mess History until settled.`,
        linkPath: '/hub',
        alsoEmail: true,
      });
      logAudit({
        messId: lr.mess_id,
        actorUserId: null,
        action: 'leave.auto_released',
        targetType: 'leave_request',
        targetId: lr.id,
      });
    }
  }

  // 4. Clean expired verification codes & old sessions
  db.prepare(`DELETE FROM sessions WHERE (idle_expires_at < ? OR abs_expires_at < ?) AND revoked_at IS NULL`).run(now, now);
}
