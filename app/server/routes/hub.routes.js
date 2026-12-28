/* Hub & Mess Creation/Join routes (Page tree sections 2 & 3 setup) */
import { getDb, withTransaction } from '../db/index.js';
import { SECURITY } from '../config.js';
import { hashPassword, verifyPassword, randomId, sha256 } from '../utils/crypto.js';
import {
  nowIso, addMsIso, normalizeMessCode, dhakaCurrentMonth,
} from '../utils/time-and-validation.js';
import { HttpError, sendJson, getClientIp } from '../utils/http.js';
import { requireOnboarded } from '../middleware/auth.js';
import { getActiveMembership, getLatestPendingOrNoticeMembership } from '../services/route-guard.service.js';
import { checkRateLimit, validateNewPassword, logAudit, notifyUser } from '../services/security.service.js';

const GENERIC_JOIN_ERR = 'Mess ID or password is incorrect.';

export function registerHubRoutes(router) {
  // Hub state (Case 1: in a mess; Case 2: not in a mess / pending / declined / expired / removed)
  router.get('/api/hub', (req, res) => {
    const { user } = requireOnboarded(req);
    const db = getDb();
    const active = getActiveMembership(user.id);
    // Hub bell displays global/company notifications ONLY (mess_id IS NULL)
    const unreadNotifs = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND mess_id IS NULL AND read_at IS NULL').get(user.id).c;

    if (active) {
      const pendingLeave = db.prepare(`
        SELECT * FROM leave_requests WHERE membership_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1
      `).get(active.id) || null;
      const memberCount = db.prepare(`
        SELECT COUNT(*) AS c FROM mess_memberships WHERE mess_id = ? AND status IN ('active', 'leaving')
      `).get(active.mess_id).c;
      const netDue = db.prepare(`
        SELECT COALESCE(SUM(CASE WHEN payment_state != 'settled' THEN amount_paisa ELSE 0 END), 0) AS due
        FROM ledger_entries WHERE mess_id = ? AND user_id = ?
      `).get(active.mess_id, user.id).due;

      return sendJson(res, 200, {
        case: 1,
        user,
        unreadNotifs,
        activeMess: {
          membershipId: active.id,
          messId: active.mess_id,
          name: active.mess_name,
          uniqueCode: active.mess_code,
          role: active.role,
          roomLabel: active.room_label,
          status: active.status,
          memberCount,
          netDuePaisa: netDue,
          pendingLeave,
        },
      });
    }

    // Case 2
    const latest = getLatestPendingOrNoticeMembership(user.id);
    let notice = null;
    if (latest) {
      const finalLedger = latest.status === 'removed'
        ? db.prepare(`
            SELECT COALESCE(SUM(CASE WHEN payment_state != 'settled' THEN amount_paisa ELSE 0 END), 0) AS outstanding
            FROM ledger_entries WHERE mess_id = ? AND user_id = ?
          `).get(latest.mess_id, user.id).outstanding
        : 0;
      const canRemind = latest.status === 'pending' && (
        !latest.last_reminded_at ||
        Date.now() - new Date(latest.last_reminded_at).getTime() >= SECURITY.PENDING_REMIND_COOLDOWN_MS
      );
      const nextRemindAt = latest.last_reminded_at
        ? addMsIso(SECURITY.PENDING_REMIND_COOLDOWN_MS, new Date(latest.last_reminded_at).getTime())
        : null;

      notice = {
        membershipId: latest.id,
        messId: latest.mess_id,
        messName: latest.mess_name,
        messCode: latest.mess_code,
        status: latest.status,
        createdAt: latest.created_at,
        expiresAt: addMsIso(SECURITY.PENDING_EXPIRE_MS, new Date(latest.created_at).getTime()),
        removalReason: latest.removal_reason,
        outstandingPaisa: finalLedger,
        canRemind,
        nextRemindAt,
      };
    }

    return sendJson(res, 200, { case: 2, user, unreadNotifs, notice });
  });

  // Preview mess rules after verifying ID + Password (step 1 of /mess/join)
  router.post('/api/mess/join/preview', (req, res, body) => {
    const { user } = requireOnboarded(req);
    const ip = getClientIp(req);
    checkRateLimit(`join:${ip}`, { max: 12, windowMs: 15 * 60 * 1000 });
    checkRateLimit(`join_u:${user.id}`, { max: 8, windowMs: 15 * 60 * 1000 });

    if (getActiveMembership(user.id)) {
      throw new HttpError(409, 'ALREADY_IN_MESS', 'You are already a member of an active mess. Leave it first.');
    }

    const code = normalizeMessCode(body.messCode);
    const password = String(body.messPassword || '');
    const inviteToken = String(body.inviteToken || '').trim();
    const db = getDb();

    let mess = null;
    if (inviteToken) {
      const inv = db.prepare(`
        SELECT m.* FROM mess_invites i
        JOIN messes m ON m.id = i.mess_id
        WHERE i.token_hash = ? AND i.revoked_at IS NULL AND i.expires_at > ? AND m.status = 'active'
      `).get(sha256(inviteToken), nowIso());
      if (!inv) throw new HttpError(400, 'INVITE_INVALID', 'This invite link is invalid or expired.');
      mess = inv;
    } else {
      mess = db.prepare(`SELECT * FROM messes WHERE unique_code = ? AND status = 'active'`).get(code);
      if (!mess || !verifyPassword(password, mess.password_hash)) {
        throw new HttpError(401, 'INVALID_MESS_CREDENTIALS', GENERIC_JOIN_ERR);
      }
    }

    const rules = db.prepare(`
      SELECT * FROM mess_bill_rules
      WHERE mess_id = ? AND version = (SELECT MAX(version) FROM mess_bill_rules WHERE mess_id = ?)
      ORDER BY item_key
    `).all(mess.id, mess.id);

    const priorBalance = db.prepare(`
      SELECT COALESCE(SUM(CASE WHEN payment_state != 'settled' THEN amount_paisa ELSE 0 END), 0) AS bal
      FROM ledger_entries WHERE mess_id = ? AND user_id = ?
    `).get(mess.id, user.id).bal;

    sendJson(res, 200, {
      mess: {
        id: mess.id,
        name: mess.name,
        uniqueCode: mess.unique_code,
        noticeDaysBeforeLeave: mess.notice_days_before_leave,
        seatOverlapPolicy: mess.seat_overlap_policy,
        mealCutoffTime: mess.meal_cutoff_time,
      },
      rules,
      ruleVersion: rules[0]?.version || 1,
      priorBalancePaisa: priorBalance,
    });
  });

  // Submit join request (step 2: user agrees to rules)
  router.post('/api/mess/join', (req, res, body) => {
    const { user } = requireOnboarded(req);
    const db = getDb();

    if (getActiveMembership(user.id)) {
      throw new HttpError(409, 'ALREADY_IN_MESS', 'You are already in an active mess.');
    }
    const existingPending = db.prepare(`SELECT id FROM mess_memberships WHERE user_id = ? AND status = 'pending'`).get(user.id);
    if (existingPending) {
      throw new HttpError(409, 'PENDING_EXISTS', 'You already have a pending join request. Cancel it before joining another mess.');
    }
    if (!body.acceptedRules) {
      throw new HttpError(400, 'RULES_REQUIRED', 'Please accept the mess rules to send a join request.');
    }

    const code = normalizeMessCode(body.messCode);
    const password = String(body.messPassword || '');
    const inviteToken = String(body.inviteToken || '').trim();
    let mess = null;

    if (inviteToken) {
      mess = db.prepare(`
        SELECT m.* FROM mess_invites i
        JOIN messes m ON m.id = i.mess_id
        WHERE i.token_hash = ? AND i.revoked_at IS NULL AND i.expires_at > ? AND m.status = 'active'
      `).get(sha256(inviteToken), nowIso());
      if (!mess) throw new HttpError(400, 'INVITE_INVALID', 'This invite link is invalid or expired.');
    } else {
      mess = db.prepare(`SELECT * FROM messes WHERE unique_code = ? AND status = 'active'`).get(code);
      if (!mess || !verifyPassword(password, mess.password_hash)) {
        throw new HttpError(401, 'INVALID_MESS_CREDENTIALS', GENERIC_JOIN_ERR);
      }
    }

    const now = nowIso();
    const memId = `mem_${randomId(10)}`;
    const latestVer = db.prepare('SELECT COALESCE(MAX(version), 1) AS v FROM mess_bill_rules WHERE mess_id = ?').get(mess.id).v;

    withTransaction((tx) => {
      tx.prepare(`
        INSERT INTO mess_memberships (id, mess_id, user_id, role, room_label, status, created_at, updated_at)
        VALUES (?, ?, ?, 'member', 'Pending', 'pending', ?, ?)
      `).run(memId, mess.id, user.id, now, now);
      tx.prepare(`
        INSERT OR IGNORE INTO mess_rule_consents (id, mess_id, rule_version, user_id, consented_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(randomId(8), mess.id, latestVer, user.id, now);
    });

    const manager = db.prepare(`SELECT user_id FROM mess_memberships WHERE mess_id = ? AND role = 'manager' AND status IN ('active', 'leaving') LIMIT 1`).get(mess.id);
    if (manager) {
      notifyUser({
        userId: manager.user_id,
        messId: mess.id,
        type: 'join_request',
        title: `New join request from ${user.fullName}`,
        body: `${user.fullName} requested to join ${mess.name}. Approve or decline in Join Requests.`,
        linkPath: '/app/mess/requests',
        alsoEmail: true,
      });
    }
    logAudit({ messId: mess.id, actorUserId: user.id, action: 'mess.join_requested', targetType: 'membership', targetId: memId, ipAddress: getClientIp(req) });
    sendJson(res, 201, { ok: true, membershipId: memId, nextRoute: '/hub' });
  });

  // Remind manager (once per 24h)
  router.post('/api/mess/pending/remind', (req, res) => {
    const { user } = requireOnboarded(req);
    const db = getDb();
    const pending = db.prepare(`
      SELECT m.*, ms.name AS mess_name FROM mess_memberships m
      JOIN messes ms ON ms.id = m.mess_id
      WHERE m.user_id = ? AND m.status = 'pending' LIMIT 1
    `).get(user.id);
    if (!pending) throw new HttpError(404, 'NO_PENDING', 'No pending join request found.');

    if (pending.last_reminded_at && Date.now() - new Date(pending.last_reminded_at).getTime() < SECURITY.PENDING_REMIND_COOLDOWN_MS) {
      throw new HttpError(429, 'REMIND_COOLDOWN', 'You can send a reminder once every 24 hours.');
    }

    db.prepare('UPDATE mess_memberships SET last_reminded_at = ?, updated_at = ? WHERE id = ?').run(nowIso(), nowIso(), pending.id);
    const manager = db.prepare(`SELECT user_id FROM mess_memberships WHERE mess_id = ? AND role = 'manager' AND status IN ('active', 'leaving') LIMIT 1`).get(pending.mess_id);
    if (manager) {
      notifyUser({
        userId: manager.user_id,
        messId: pending.mess_id,
        type: 'join_reminder',
        title: `Reminder: ${user.fullName} is waiting to join`,
        body: `Review ${user.fullName}'s pending request for ${pending.mess_name}.`,
        linkPath: '/app/mess/requests',
        alsoEmail: true,
      });
    }
    sendJson(res, 200, { ok: true, message: 'Reminder sent to the manager.' });
  });

  // Cancel pending request
  router.post('/api/mess/pending/cancel', (req, res) => {
    const { user } = requireOnboarded(req);
    const resDb = getDb().prepare(`
      UPDATE mess_memberships SET status = 'cancelled', updated_at = ?
      WHERE user_id = ? AND status = 'pending'
    `).run(nowIso(), user.id);
    if (resDb.changes === 0) throw new HttpError(404, 'NO_PENDING', 'No pending request to cancel.');
    sendJson(res, 200, { ok: true, nextRoute: '/hub' });
  });

  // Create mess (auto-cancels any pending join request!)
  router.post('/api/mess/create', (req, res, body) => {
    const { user } = requireOnboarded(req);
    if (getActiveMembership(user.id)) {
      throw new HttpError(409, 'ALREADY_IN_MESS', 'You are already in an active mess.');
    }

    const name = String(body.name || '').trim();
    const uniqueCode = normalizeMessCode(body.uniqueCode);
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');
    const paymentNumber = String(body.paymentNumber || '').trim();
    const billRules = Array.isArray(body.rules) && body.rules.length > 0 ? body.rules : [
      { itemName: 'Seat rent', itemKey: 'rent', chargeType: 'fixed', splitMethod: 'seat', leavePolicy: 'full_month', joinPolicy: 'prorated' },
      { itemName: 'Utility', itemKey: 'utility', chargeType: 'fixed', splitMethod: 'equal', leavePolicy: 'full_month', joinPolicy: 'prorated' },
      { itemName: 'Meals', itemKey: 'meals', chargeType: 'usage', splitMethod: 'meal', leavePolicy: 'prorated', joinPolicy: 'prorated' },
      { itemName: 'Your bazar', itemKey: 'bazar', chargeType: 'usage', splitMethod: 'meal', leavePolicy: 'prorated', joinPolicy: 'prorated' },
    ];

    if (name.length < 2 || name.length > 60) throw new HttpError(400, 'INVALID_NAME', 'Enter a mess name (2–60 characters).');
    if (uniqueCode.length < 4 || uniqueCode.length > 24) throw new HttpError(400, 'INVALID_CODE', 'Unique Mess ID must be 4–24 letters, numbers, or dashes.');
    validateNewPassword(password);
    if (password !== confirmPassword) throw new HttpError(400, 'PASSWORD_MISMATCH', 'Mess passwords do not match.');

    const db = getDb();
    if (db.prepare('SELECT id FROM messes WHERE unique_code = ?').get(uniqueCode)) {
      throw new HttpError(409, 'MESS_CODE_TAKEN', 'That Mess ID is already taken. Try another one.');
    }

    const now = nowIso();
    const month = dhakaCurrentMonth();
    const messId = `m_${randomId(10)}`;
    const memId = `mem_${randomId(10)}`;
    const rawInviteToken = `INV-${randomId(16)}`;
    const inviteExpires = addMsIso(SECURITY.INVITE_DEFAULT_EXPIRY_MS);

    withTransaction((tx) => {
      // Auto-cancel any pending join request
      tx.prepare(`
        UPDATE mess_memberships SET status = 'cancelled', updated_at = ?
        WHERE user_id = ? AND status = 'pending'
      `).run(now, user.id);

      tx.prepare(`
        INSERT INTO messes (
          id, name, unique_code, password_hash, created_by, status,
          payment_number, payment_method, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'active', ?, 'bKash', ?, ?)
      `).run(messId, name, uniqueCode, hashPassword(password), user.id, paymentNumber || '01XXX-XXXXXX', now, now);

      tx.prepare(`
        INSERT INTO mess_memberships (
          id, mess_id, user_id, role, room_label, seat_units, status, joined_at, created_at, updated_at
        ) VALUES (?, ?, ?, 'manager', 'Room 1', 1, 'active', ?, ?, ?)
      `).run(memId, messId, user.id, now, now, now);

      tx.prepare(`
        INSERT INTO mess_invites (id, mess_id, token_hash, created_by, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(randomId(10), messId, sha256(rawInviteToken), user.id, inviteExpires, now);

      const insRule = tx.prepare(`
        INSERT INTO mess_bill_rules (
          id, mess_id, version, effective_month, item_name, item_key,
          charge_type, split_method, leave_policy, join_policy, created_by, created_at
        ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of billRules) {
        insRule.run(
          randomId(8), messId, month,
          String(r.itemName || 'Bill').slice(0, 40),
          String(r.itemKey || 'utility'),
          r.chargeType === 'usage' ? 'usage' : 'fixed',
          ['equal', 'seat', 'meal'].includes(r.splitMethod) ? r.splitMethod : 'equal',
          r.leavePolicy === 'prorated' ? 'prorated' : 'full_month',
          ['full_month', 'prorated', 'next_month'].includes(r.joinPolicy) ? r.joinPolicy : 'prorated',
          user.id, now
        );
      }

      tx.prepare(`
        INSERT INTO mess_rule_consents (id, mess_id, rule_version, user_id, consented_at)
        VALUES (?, ?, 1, ?, ?)
      `).run(randomId(8), messId, user.id, now);
    });

    logAudit({ messId, actorUserId: user.id, action: 'mess.created', targetType: 'mess', targetId: messId, ipAddress: getClientIp(req) });
    sendJson(res, 201, {
      ok: true,
      mess: {
        id: messId,
        name,
        uniqueCode,
        inviteLink: `/mess/join?invite=${rawInviteToken}`,
        inviteExpiresAt: inviteExpires,
      },
      nextRoute: '/mess/created',
    });
  });
}
