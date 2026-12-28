/* Main App Shell & Manager Operations routes (Page tree sections 3 & 6) */
import { getDb, withTransaction } from '../db/index.js';
import { SECURITY } from '../config.js';
import { hashPassword, randomId, sha256 } from '../utils/crypto.js';
import {
  nowIso, addMsIso, dhakaCurrentMonth, dhakaToday, endOfDhakaDayIso,
  tenthOfNextMonth, nextMonth, isValidDateStr, toPaisa,
} from '../utils/time-and-validation.js';
import { HttpError, sendJson, getClientIp } from '../utils/http.js';
import { requireMessMember, requireManager, verifyStepUp } from '../middleware/auth.js';
import { validateNewPassword, logAudit, notifyUser } from '../services/security.service.js';

function summarizeMemberCells(db, messId, userId, month) {
  const rows = db.prepare(`
    SELECT category, SUM(amount_paisa) AS amt,
           GROUP_CONCAT(DISTINCT payment_state) AS states
    FROM ledger_entries
    WHERE mess_id = ? AND user_id = ? AND billing_month = ?
      AND category IN ('meals', 'utility', 'rent', 'bazar')
    GROUP BY category
  `).all(messId, userId, month);

  const map = {};
  for (const r of rows) {
    const states = String(r.states || '').split(',').filter(Boolean);
    let state = 'none';
    if (states.includes('due')) state = 'due';
    else if (states.includes('verifying')) state = 'verifying';
    else if (states.includes('settled')) state = 'settled';
    map[r.category] = { amountPaisa: r.amt || 0, state };
  }

  return ['meals', 'utility', 'rent', 'bazar'].map((key) => ({
    key,
    amountPaisa: map[key]?.amountPaisa ?? 0,
    state: map[key]?.state ?? 'none',
  }));
}

export function registerMessRoutes(router) {
  // === HOME DASHBOARD (Four Cells + Equation + Meal rate + Bazar turn) ===
  router.get('/api/app/home', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const month = dhakaCurrentMonth();
    const today = dhakaToday();

    const cells = summarizeMemberCells(db, membership.mess_id, user.id, month);
    const mealMap = Object.fromEntries(cells.map((c) => [c.key, c]));

    const mealTotalRow = db.prepare(`
      SELECT COALESCE(SUM(count), 0) AS total_meals FROM meals
      WHERE mess_id = ? AND meal_date LIKE ?
    `).get(membership.mess_id, `${month}%`);
    const myMealsRow = db.prepare(`
      SELECT COALESCE(SUM(count), 0) AS my_meals FROM meals
      WHERE mess_id = ? AND user_id = ? AND meal_date LIKE ?
    `).get(membership.mess_id, user.id, `${month}%`);

    const totalMeals = mealTotalRow.total_meals || 0;
    const myMeals = myMealsRow.my_meals || 0;

    // Total meal cost across mess for rate formula (keeps exact seed match ৳11,004 ÷ 210 = ৳52.40)
    const mealCostRow = db.prepare(`
      SELECT COALESCE(SUM(amount_paisa), 0) AS cost FROM ledger_entries
      WHERE mess_id = ? AND billing_month = ? AND category = 'meals'
    `).get(membership.mess_id, month);
    const totalMealCostPaisa = mealCostRow.cost || 0;
    const mealRatePaisa = totalMeals > 0 ? Math.round(totalMealCostPaisa / totalMeals) : 0;

    // Due calculation (only unsettled items)
    const ledgerRows = db.prepare(`
      SELECT * FROM ledger_entries
      WHERE mess_id = ? AND user_id = ? AND billing_month = ?
      ORDER BY created_at DESC
    `).all(membership.mess_id, user.id, month);

    const hasDue = ledgerRows.some((l) => l.payment_state === 'due' && l.amount_paisa > 0);
    const hasVerifying = ledgerRows.some((l) => l.payment_state === 'verifying');
    const overallPhase = hasDue ? 'is-due' : hasVerifying ? 'is-live' : 'is-settled';

    const unpaidPositive = ledgerRows
      .filter((l) => l.payment_state !== 'settled' && l.amount_paisa > 0)
      .reduce((a, b) => a + b.amount_paisa, 0);
    const bazarCredit = Math.abs(mealMap.bazar?.amountPaisa < 0 ? mealMap.bazar.amountPaisa : 0);
    const netDuePaisa = overallPhase === 'is-settled' ? 0 : Math.max(0, unpaidPositive - bazarCredit);

    const lastRejected = ledgerRows.find((l) => l.payment_state === 'due' && l.rejection_reason)?.rejection_reason || null;

    // Bazar schedule
    const todayDuty = db.prepare(`
      SELECT u.full_name, u.id FROM bazar_schedule b JOIN users u ON u.id = b.user_id
      WHERE b.mess_id = ? AND b.duty_date = ?
    `).get(membership.mess_id, today);
    const tomorrowStr = `${month}-${String(Math.min(31, Number(today.slice(8, 10)) + 1)).padStart(2, '0')}`;
    const tomorrowDuty = db.prepare(`
      SELECT u.full_name, u.id FROM bazar_schedule b JOIN users u ON u.id = b.user_id
      WHERE b.mess_id = ? AND b.duty_date = ?
    `).get(membership.mess_id, tomorrowStr);

    // Manager verifying queue
    const pendingPayments = membership.role === 'manager'
      ? db.prepare(`
          SELECT l.user_id, u.full_name, SUM(l.amount_paisa) AS total_paisa,
                 MAX(l.payment_method) AS payment_method, MAX(l.paid_sent_at) AS paid_sent_at,
                 COUNT(*) AS entry_count
          FROM ledger_entries l
          JOIN users u ON u.id = l.user_id
          WHERE l.mess_id = ? AND l.billing_month = ? AND l.payment_state = 'verifying'
          GROUP BY l.user_id, u.full_name
        `).all(membership.mess_id, month)
      : [];

    // Mess bell displays BOTH global company notifications AND this mess's alerts
    const unreadNotifs = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND (mess_id IS NULL OR mess_id = ?) AND read_at IS NULL').get(user.id, membership.mess_id).c;
    const pendingRequestsCount = membership.role === 'manager'
      ? db.prepare(`SELECT COUNT(*) AS c FROM mess_memberships WHERE mess_id = ? AND status = 'pending'`).get(membership.mess_id).c
      : 0;
    const pendingLeaveCount = membership.role === 'manager'
      ? db.prepare(`SELECT COUNT(*) AS c FROM leave_requests WHERE mess_id = ? AND status = 'pending'`).get(membership.mess_id).c
      : 0;

    sendJson(res, 200, {
      month,
      today,
      mess: {
        id: membership.mess_id,
        name: membership.mess_name,
        uniqueCode: membership.mess_code,
        paymentNumber: membership.payment_number,
        paymentMethod: membership.payment_method,
        role: membership.role,
        membershipStatus: membership.status,
      },
      myMeals,
      totalMeals,
      totalMealCostPaisa,
      mealRatePaisa,
      cells,
      netDuePaisa,
      bazarCreditPaisa: bazarCredit,
      unpaidPositivePaisa: unpaidPositive,
      overallPhase,
      rejectionReason: lastRejected,
      todayBazar: todayDuty ? { userId: todayDuty.id, name: todayDuty.id === user.id ? 'You' : todayDuty.full_name } : null,
      tomorrowBazar: tomorrowDuty ? { userId: tomorrowDuty.id, name: tomorrowDuty.id === user.id ? 'You' : tomorrowDuty.full_name } : null,
      pendingPayments,
      unreadNotifs,
      pendingRequestsCount,
      pendingLeaveCount,
    });
  });

  // Member marks current month's due items as sent (→ Verifying / striped, NEVER Paid!)
  router.post('/api/app/payments/mark-sent', (req, res, body) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const month = dhakaCurrentMonth();
    const method = String(body.method || membership.payment_method || 'bKash').slice(0, 30);
    const txRef = String(body.txRef || '').trim().slice(0, 60);
    const now = nowIso();

    const changed = db.prepare(`
      UPDATE ledger_entries
      SET payment_state = 'verifying', payment_method = ?, tx_ref = ?, paid_sent_at = ?,
          rejection_reason = NULL, updated_at = ?
      WHERE mess_id = ? AND user_id = ? AND billing_month = ?
        AND payment_state = 'due' AND amount_paisa > 0
    `).run(method, txRef || null, now, now, membership.mess_id, user.id, month).changes;

    if (changed === 0) throw new HttpError(400, 'NOTHING_DUE', 'There are no due items to mark as paid.');

    const manager = db.prepare(`SELECT user_id FROM mess_memberships WHERE mess_id = ? AND role = 'manager' AND status IN ('active', 'leaving') LIMIT 1`).get(membership.mess_id);
    if (manager && manager.user_id !== user.id) {
      notifyUser({
        userId: manager.user_id,
        messId: membership.mess_id,
        type: 'payment_sent',
        title: `${user.fullName} marked payment as sent`,
        body: `Via ${method}. Verify to mark cells solid (Paid).`,
        linkPath: '/app/home',
      });
    }
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'payment.marked_sent', metadata: { method, changed } });
    sendJson(res, 200, { ok: true, state: 'verifying', message: 'Sent. Waiting for the manager.' });
  });

  // Manager verifies or rejects a member's sent payment
  router.post('/api/app/payments/decide', (req, res, body) => {
    const { user, membership } = requireManager(req);
    const db = getDb();
    const targetUserId = String(body.userId || '');
    const decision = String(body.decision || '');
    const reason = String(body.reason || 'Transaction ID did not match. Pay again or talk to the manager.').trim().slice(0, 200);
    const month = dhakaCurrentMonth();
    const now = nowIso();

    if (!targetUserId || !['verify', 'reject'].includes(decision)) {
      throw new HttpError(400, 'INVALID_REQUEST', 'Select verify or reject for a valid member.');
    }

    if (decision === 'verify') {
      const resDb = db.prepare(`
        UPDATE ledger_entries
        SET payment_state = 'settled', verified_by = ?, verified_at = ?, rejection_reason = NULL, updated_at = ?
        WHERE mess_id = ? AND user_id = ? AND billing_month = ? AND payment_state = 'verifying'
      `).run(user.id, now, now, membership.mess_id, targetUserId, month);
      if (resDb.changes === 0) throw new HttpError(404, 'NO_VERIFYING', 'No verifying payments found for that member.');
      notifyUser({
        userId: targetUserId,
        messId: membership.mess_id,
        type: 'payment_verified',
        title: 'Payment verified by manager',
        body: 'Your payment is now marked Paid ✓.',
        linkPath: '/app/home',
      });
      logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'payment.verified', targetType: 'user', targetId: targetUserId });
    } else {
      const resDb = db.prepare(`
        UPDATE ledger_entries
        SET payment_state = 'due', rejection_reason = ?, updated_at = ?
        WHERE mess_id = ? AND user_id = ? AND billing_month = ? AND payment_state = 'verifying'
      `).run(reason, now, membership.mess_id, targetUserId, month);
      if (resDb.changes === 0) throw new HttpError(404, 'NO_VERIFYING', 'No verifying payments found for that member.');
      notifyUser({
        userId: targetUserId,
        messId: membership.mess_id,
        type: 'payment_rejected',
        title: 'Payment rejected by manager',
        body: reason,
        linkPath: '/app/home',
      });
      logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'payment.rejected', targetType: 'user', targetId: targetUserId, metadata: { reason } });
    }
    sendJson(res, 200, { ok: true, decision });
  });

  // Add entry from (+) bottom sheet
  router.post('/api/app/entries', (req, res, body) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const type = String(body.type || '');
    const title = String(body.title || '').trim().slice(0, 80);
    const amountTaka = Number(body.amount);
    const date = String(body.date || dhakaToday());
    const month = date.slice(0, 7);

    // Server rule: disallow entries after chosen leave last_day
    if (membership.leave_effective_date && date > membership.leave_effective_date) {
      throw new HttpError(400, 'PAST_LEAVE_DATE', `Cannot add entries after your last day (${membership.leave_effective_date}).`);
    }

    const now = nowIso();
    if (type === 'meal') {
      const count = Number(body.count);
      if (!Number.isFinite(count) || count < 0 || count > 10) throw new HttpError(400, 'INVALID_COUNT', 'Meal count must be between 0 and 10.');
      if (!isValidDateStr(date)) throw new HttpError(400, 'INVALID_DATE', 'Choose a valid date.');
      db.prepare(`
        INSERT INTO meals (id, mess_id, user_id, meal_date, count, note, updated_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(mess_id, user_id, meal_date)
        DO UPDATE SET count = excluded.count, updated_by = excluded.updated_by, updated_at = excluded.updated_at
      `).run(randomId(10), membership.mess_id, user.id, date, count, title || null, user.id, now, now);
      return sendJson(res, 201, { ok: true, message: 'Meal entry updated.' });
    }

    if (!title) throw new HttpError(400, 'TITLE_REQUIRED', 'Write a short description of what you bought.');
    if (!Number.isFinite(amountTaka) || amountTaka <= 0) throw new HttpError(400, 'INVALID_AMOUNT', 'Enter a positive amount in ৳.');

    const amountPaisa = toPaisa(amountTaka);
    const category = type === 'water' || type === 'utility' ? 'utility' : 'bazar';
    // Bazar entries credit the buyer negatively against their due!
    const signedPaisa = category === 'bazar' ? -amountPaisa : amountPaisa;
    const state = category === 'bazar' ? 'verifying' : 'due';

    db.prepare(`
      INSERT INTO ledger_entries (
        id, mess_id, user_id, billing_month, category, title, amount_paisa,
        payment_state, payment_method, paid_sent_at, is_locked, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `).run(
      randomId(10), membership.mess_id, user.id, month, category, title, signedPaisa,
      state, category === 'bazar' ? 'bazar' : null, category === 'bazar' ? now : null,
      user.id, now, now
    );
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'entry.added', metadata: { category, title, amountPaisa } });
    sendJson(res, 201, { ok: true, message: `${title} added.` });
  });

  // === MESS OVERVIEW TAB (/app/mess) ===
  router.get('/api/app/mess', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const month = dhakaCurrentMonth();
    const today = dhakaToday();

    const membersRaw = db.prepare(`
      SELECT m.user_id, m.role, m.room_label, m.status, u.full_name,
             COALESCE((SELECT SUM(ml.count) FROM meals ml WHERE ml.mess_id = m.mess_id AND ml.user_id = m.user_id AND ml.meal_date LIKE ?), 0) AS meal_count
      FROM mess_memberships m
      JOIN users u ON u.id = m.user_id
      WHERE m.mess_id = ? AND m.status IN ('active', 'leaving')
      ORDER BY CASE WHEN m.user_id = ? THEN 0 WHEN m.role = 'manager' THEN 1 ELSE 2 END, u.full_name
    `).all(`${month}%`, membership.mess_id, user.id);

    const members = membersRaw.map((m) => {
      const cells = summarizeMemberCells(db, membership.mess_id, m.user_id, month);
      const settledCount = cells.filter((c) => c.state === 'settled').length;
      const verifyingCount = cells.filter((c) => c.state === 'verifying').length;
      return {
        userId: m.user_id,
        name: m.user_id === user.id ? 'You' : m.full_name,
        fullName: m.full_name,
        role: m.role,
        roomLabel: m.room_label,
        status: m.status,
        meals: m.meal_count,
        cells,
        settledCount,
        badge: settledCount === 4 ? 'Complete' : verifyingCount > 0 ? 'Verifying' : `${settledCount} of 4`,
      };
    });

    const manager = membersRaw.find((m) => m.role === 'manager');
    const bills = db.prepare(`
      SELECT * FROM mess_utility_bills WHERE mess_id = ? AND billing_month = ? ORDER BY created_at
    `).all(membership.mess_id, month);
    const todayDuty = db.prepare(`
      SELECT u.full_name, u.id FROM bazar_schedule b JOIN users u ON u.id = b.user_id WHERE b.mess_id = ? AND b.duty_date = ?
    `).get(membership.mess_id, today);
    const tomorrowStr = `${month}-${String(Math.min(31, Number(today.slice(8, 10)) + 1)).padStart(2, '0')}`;
    const tomorrowDuty = db.prepare(`
      SELECT u.full_name, u.id FROM bazar_schedule b JOIN users u ON u.id = b.user_id WHERE b.mess_id = ? AND b.duty_date = ?
    `).get(membership.mess_id, tomorrowStr);

    sendJson(res, 200, {
      month,
      mess: {
        id: membership.mess_id,
        name: membership.mess_name,
        uniqueCode: membership.mess_code,
        managerName: manager ? manager.full_name : '—',
        role: membership.role,
        memberCount: members.length,
        paymentMethod: membership.payment_method || 'bKash',
        paymentNumber: membership.payment_number || '',
        mealCutoffTime: membership.meal_cutoff_time || '10:00',
      },
      todayBazar: todayDuty ? (todayDuty.id === user.id ? 'You' : todayDuty.full_name) : '—',
      tomorrowBazar: tomorrowDuty ? (tomorrowDuty.id === user.id ? 'You' : tomorrowDuty.full_name) : '—',
      members,
      bills,
    });
  });

  // Manager updates Mess Profile (name, payment method/number, meal cut-off)
  router.post('/api/app/mess/profile', (req, res, body) => {
    const { user, membership } = requireManager(req);
    const name = String(body.name || '').trim();
    const paymentMethod = String(body.paymentMethod || 'bKash').trim().slice(0, 30);
    const paymentNumber = String(body.paymentNumber || '').trim().slice(0, 30);
    const mealCutoffTime = String(body.mealCutoffTime || '10:00').trim().slice(0, 5);

    if (name.length < 2 || name.length > 60) {
      throw new HttpError(400, 'INVALID_NAME', 'Enter a mess name (2–60 characters).');
    }
    if (!/^\d{2}:\d{2}$/.test(mealCutoffTime)) {
      throw new HttpError(400, 'INVALID_TIME', 'Meal cut-off must be in HH:MM format (e.g. 10:00).');
    }

    getDb().prepare(`
      UPDATE messes
      SET name = ?, payment_method = ?, payment_number = ?, meal_cutoff_time = ?, updated_at = ?
      WHERE id = ?
    `).run(name, paymentMethod, paymentNumber, mealCutoffTime, nowIso(), membership.mess_id);

    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.profile_updated', metadata: { name, paymentMethod } });
    sendJson(res, 200, { ok: true, name, paymentMethod, paymentNumber, mealCutoffTime });
  });

  // === CALENDAR TAB (/app/calendar) ===
  router.get('/api/app/calendar', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const month = dhakaCurrentMonth();

    const meals = db.prepare(`
      SELECT meal_date, count FROM meals
      WHERE mess_id = ? AND user_id = ? AND meal_date LIKE ?
      ORDER BY meal_date
    `).all(membership.mess_id, user.id, `${month}%`);
    const duties = db.prepare(`
      SELECT duty_date, user_id FROM bazar_schedule
      WHERE mess_id = ? AND duty_date LIKE ?
    `).all(membership.mess_id, `${month}%`);
    const myEntries = db.prepare(`
      SELECT id, billing_month, category, title, amount_paisa, payment_state, created_at
      FROM ledger_entries
      WHERE mess_id = ? AND user_id = ? AND billing_month = ?
      ORDER BY created_at DESC
    `).all(membership.mess_id, user.id, month);

    sendJson(res, 200, {
      month,
      today: dhakaToday(),
      meals,
      myDutyDates: duties.filter((d) => d.user_id === user.id).map((d) => d.duty_date),
      entries: myEntries,
      cutoffTime: membership.meal_cutoff_time,
    });
  });

  // === LEAVE FLOW (/mess/leave) ===
  router.get('/api/mess/leave/preview', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const month = dhakaCurrentMonth();
    const url = new URL(req.url, 'http://localhost');
    const lastDay = url.searchParams.get('lastDay') || dhakaToday();

    const existing = db.prepare(`SELECT * FROM leave_requests WHERE membership_id = ? AND status = 'pending'`).get(membership.id);
    const ledger = db.prepare(`
      SELECT * FROM ledger_entries WHERE mess_id = ? AND user_id = ? AND billing_month = ?
    `).all(membership.mess_id, user.id, month);

    const duePaisa = ledger.filter((l) => l.payment_state !== 'settled' && l.amount_paisa > 0).reduce((s, l) => s + l.amount_paisa, 0);
    const fixedPaisa = ledger.filter((l) => ['rent', 'utility'].includes(l.category) && l.amount_paisa > 0).reduce((s, l) => s + l.amount_paisa, 0);
    const creditPaisa = ledger.filter((l) => l.amount_paisa < 0).reduce((s, l) => s + Math.abs(l.amount_paisa), 0);
    const ruleVer = db.prepare('SELECT COALESCE(MAX(version), 1) AS v FROM mess_bill_rules WHERE mess_id = ?').get(membership.mess_id).v;

    const autoReleaseTs = Math.max(Date.now() + SECURITY.LEAVE_AUTO_RELEASE_MS, new Date(endOfDhakaDayIso(lastDay)).getTime());

    sendJson(res, 200, {
      isManager: membership.role === 'manager',
      messName: membership.mess_name,
      lastDay,
      ruleVersion: ruleVer,
      previewDuePaisa: Math.max(0, duePaisa - creditPaisa),
      previewFixedPaisa: fixedPaisa,
      previewCreditPaisa: creditPaisa,
      autoReleaseAt: new Date(autoReleaseTs).toISOString(),
      finalBillDeadline: tenthOfNextMonth(lastDay),
      existingRequest: existing || null,
    });
  });

  router.post('/api/mess/leave', (req, res, body) => {
    const { user, membership } = requireMessMember(req);
    if (membership.role === 'manager') {
      throw new HttpError(400, 'MANAGER_TRANSFER_FIRST', 'Managers must transfer responsibility before leaving (or close the mess if alone).');
    }
    const lastDay = String(body.lastDay || '');
    if (!isValidDateStr(lastDay)) throw new HttpError(400, 'INVALID_DATE', 'Choose a valid last day.');
    const db = getDb();
    if (db.prepare(`SELECT id FROM leave_requests WHERE membership_id = ? AND status = 'pending'`).get(membership.id)) {
      throw new HttpError(409, 'LEAVE_EXISTS', 'You already have a pending leave request.');
    }

    const month = dhakaCurrentMonth();
    const ledger = db.prepare(`SELECT * FROM ledger_entries WHERE mess_id = ? AND user_id = ? AND billing_month = ?`).all(membership.mess_id, user.id, month);
    const duePaisa = ledger.filter((l) => l.payment_state !== 'settled' && l.amount_paisa > 0).reduce((s, l) => s + l.amount_paisa, 0);
    const fixedPaisa = ledger.filter((l) => ['rent', 'utility'].includes(l.category) && l.amount_paisa > 0).reduce((s, l) => s + l.amount_paisa, 0);
    const creditPaisa = ledger.filter((l) => l.amount_paisa < 0).reduce((s, l) => s + Math.abs(l.amount_paisa), 0);
    const ruleVer = db.prepare('SELECT COALESCE(MAX(version), 1) AS v FROM mess_bill_rules WHERE mess_id = ?').get(membership.mess_id).v;

    // Auto-release: 72 hours after request, NEVER before chosen last_day
    const autoReleaseAt = new Date(
      Math.max(Date.now() + SECURITY.LEAVE_AUTO_RELEASE_MS, new Date(endOfDhakaDayIso(lastDay)).getTime())
    ).toISOString();
    const now = nowIso();
    const reqId = `lr_${randomId(10)}`;

    withTransaction((tx) => {
      tx.prepare(`
        INSERT INTO leave_requests (
          id, mess_id, membership_id, user_id, last_day, rule_version_snapshot,
          preview_due_paisa, preview_fixed_paisa, preview_credit_paisa,
          status, auto_release_at, final_bill_deadline, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
      `).run(reqId, membership.mess_id, membership.id, user.id, lastDay, ruleVer, Math.max(0, duePaisa - creditPaisa), fixedPaisa, creditPaisa, autoReleaseAt, tenthOfNextMonth(lastDay), now, now);

      tx.prepare(`
        UPDATE mess_memberships
        SET status = 'leaving', leave_requested_at = ?, leave_effective_date = ?, leave_auto_release_at = ?, updated_at = ?
        WHERE id = ?
      `).run(now, lastDay, autoReleaseAt, now, membership.id);
    });

    const manager = db.prepare(`SELECT user_id FROM mess_memberships WHERE mess_id = ? AND role = 'manager' AND status IN ('active', 'leaving') LIMIT 1`).get(membership.mess_id);
    if (manager) {
      notifyUser({
        userId: manager.user_id,
        messId: membership.mess_id,
        type: 'leave_requested',
        title: `${user.fullName} requested to leave`,
        body: `Last day: ${lastDay}. Auto-releases after 72h if no action is taken.`,
        linkPath: '/app/mess/leave-requests',
        alsoEmail: true,
      });
    }
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'leave.requested', targetType: 'leave_request', targetId: reqId });
    sendJson(res, 201, { ok: true, id: reqId, autoReleaseAt });
  });

  router.post('/api/mess/leave/cancel', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const lr = db.prepare(`SELECT * FROM leave_requests WHERE membership_id = ? AND status = 'pending'`).get(membership.id);
    if (!lr) throw new HttpError(404, 'NO_LEAVE', 'No pending leave request to cancel.');

    const now = nowIso();
    withTransaction((tx) => {
      tx.prepare(`UPDATE leave_requests SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(now, lr.id);
      tx.prepare(`UPDATE mess_memberships SET status = 'active', leave_requested_at = NULL, leave_effective_date = NULL, leave_auto_release_at = NULL, updated_at = ? WHERE id = ?`).run(now, membership.id);
    });
    sendJson(res, 200, { ok: true });
  });

  // === MANAGER: JOIN REQUESTS (/app/mess/requests) ===
  router.get('/api/app/mess/requests', (req, res) => {
    const { membership } = requireManager(req);
    const rows = getDb().prepare(`
      SELECT m.id, m.user_id, m.created_at, m.last_reminded_at, u.full_name, u.email, u.phone
      FROM mess_memberships m
      JOIN users u ON u.id = m.user_id
      WHERE m.mess_id = ? AND m.status = 'pending'
      ORDER BY m.created_at ASC
    `).all(membership.mess_id);
    sendJson(res, 200, { requests: rows });
  });

  router.post('/api/app/mess/requests/:id/decide', (req, res, body, params) => {
    const { user, membership } = requireManager(req);
    const decision = String(body.decision || '');
    const roomLabel = String(body.roomLabel || 'Room 2').trim().slice(0, 30);
    if (!['approve', 'decline'].includes(decision)) {
      throw new HttpError(400, 'INVALID_DECISION', 'Choose approve or decline.');
    }

    const db = getDb();
    const target = db.prepare(`SELECT * FROM mess_memberships WHERE id = ? AND mess_id = ? AND status = 'pending'`).get(params.id, membership.mess_id);
    if (!target) throw new HttpError(404, 'REQUEST_NOT_FOUND', 'Pending request not found.');

    const now = nowIso();
    if (decision === 'approve') {
      // Security rule: verify at the moment of approval that user is NOT in another active mess!
      const alreadyActive = db.prepare(`SELECT id FROM mess_memberships WHERE user_id = ? AND status IN ('active', 'leaving')`).get(target.user_id);
      if (alreadyActive) {
        db.prepare(`UPDATE mess_memberships SET status = 'declined', removal_reason = 'Already joined another mess', updated_at = ? WHERE id = ?`).run(now, target.id);
        throw new HttpError(409, 'USER_IN_OTHER_MESS', 'This person is already active in another mess.');
      }
      db.prepare(`
        UPDATE mess_memberships SET status = 'active', role = 'member', room_label = ?, joined_at = ?, updated_at = ?
        WHERE id = ?
      `).run(roomLabel, now, now, target.id);
      notifyUser({
        userId: target.user_id,
        messId: membership.mess_id,
        type: 'join_approved',
        title: `Welcome to ${membership.mess_name}!`,
        body: `Your request was approved. Open the mess to see meals and bills.`,
        linkPath: '/app/home',
        alsoEmail: true,
      });
      logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.join_approved', targetType: 'user', targetId: target.user_id });
    } else {
      db.prepare(`UPDATE mess_memberships SET status = 'declined', removal_reason = ?, updated_at = ? WHERE id = ?`)
        .run(String(body.reason || 'Declined by manager').slice(0, 160), now, target.id);
      notifyUser({
        userId: target.user_id,
        messId: membership.mess_id,
        type: 'join_declined',
        title: `Join request declined`,
        body: `Your request to join ${membership.mess_name} was declined. You can request another mess.`,
        linkPath: '/hub',
        alsoEmail: true,
      });
      logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.join_declined', targetType: 'user', targetId: target.user_id });
    }
    sendJson(res, 200, { ok: true, decision });
  });

  // === MANAGER: LEAVE REQUESTS (/app/mess/leave-requests) ===
  router.get('/api/app/mess/leave-requests', (req, res) => {
    const { membership } = requireManager(req);
    const rows = getDb().prepare(`
      SELECT lr.*, u.full_name, u.email
      FROM leave_requests lr
      JOIN users u ON u.id = lr.user_id
      WHERE lr.mess_id = ?
      ORDER BY CASE WHEN lr.status = 'pending' THEN 0 ELSE 1 END, lr.created_at DESC
    `).all(membership.mess_id);
    sendJson(res, 200, { leaveRequests: rows });
  });

  router.post('/api/app/mess/leave-requests/:id/decide', (req, res, body, params) => {
    const { user, membership } = requireManager(req);
    const action = String(body.action || '');
    const objectionNote = String(body.objectionNote || '').trim().slice(0, 300);
    const db = getDb();
    const lr = db.prepare(`SELECT * FROM leave_requests WHERE id = ? AND mess_id = ?`).get(params.id, membership.mess_id);
    if (!lr) throw new HttpError(404, 'NOT_FOUND', 'Leave request not found.');

    const now = nowIso();
    if (action === 'approve') {
      const changed = db.prepare(`
        UPDATE leave_requests SET status = 'approved', manager_decided_by = ?, decided_at = ?, objection_note = ?, updated_at = ?
        WHERE id = ? AND status = 'pending'
      `).run(user.id, now, objectionNote || lr.objection_note, now, lr.id).changes;
      if (changed > 0) {
        db.prepare(`UPDATE mess_memberships SET status = 'left', updated_at = ? WHERE id = ?`).run(now, lr.membership_id);
        notifyUser({
          userId: lr.user_id,
          messId: membership.mess_id,
          type: 'leave_approved',
          title: 'Leave request approved',
          body: `You have been released from ${membership.mess_name}. Any remaining balance stays visible in your Mess History.`,
          linkPath: '/hub',
          alsoEmail: true,
        });
        logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'leave.approved', targetType: 'leave_request', targetId: lr.id });
      }
    } else if (action === 'note') {
      // Note does NOT block release!
      db.prepare(`UPDATE leave_requests SET objection_note = ?, updated_at = ? WHERE id = ?`).run(objectionNote, now, lr.id);
      notifyUser({
        userId: lr.user_id,
        messId: membership.mess_id,
        type: 'leave_note',
        title: 'Manager added a note on your leave request',
        body: objectionNote,
        linkPath: '/mess/leave',
        alsoEmail: true,
      });
    } else {
      throw new HttpError(400, 'INVALID_ACTION', 'Choose approve or note.');
    }
    sendJson(res, 200, { ok: true });
  });

  // === MANAGER: TRANSFER (/app/mess/transfer) ===
  router.get('/api/app/mess/transfer', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const candidates = db.prepare(`
      SELECT m.user_id, u.full_name, m.room_label
      FROM mess_memberships m JOIN users u ON u.id = m.user_id
      WHERE m.mess_id = ? AND m.status = 'active' AND m.user_id != ?
    `).all(membership.mess_id, user.id);
    const pending = db.prepare(`
      SELECT t.*, uf.full_name AS from_name, ut.full_name AS to_name
      FROM manager_transfers t
      JOIN users uf ON uf.id = t.from_user_id
      JOIN users ut ON ut.id = t.to_user_id
      WHERE t.mess_id = ? AND t.status = 'pending'
      ORDER BY t.created_at DESC LIMIT 1
    `).get(membership.mess_id) || null;
    sendJson(res, 200, { role: membership.role, candidates, pending });
  });

  router.post('/api/app/mess/transfer', (req, res, body) => {
    const { user, membership } = requireManager(req);
    const toUserId = String(body.toUserId || '');
    const db = getDb();
    const target = db.prepare(`SELECT user_id FROM mess_memberships WHERE mess_id = ? AND user_id = ? AND status = 'active'`).get(membership.mess_id, toUserId);
    if (!target || toUserId === user.id) throw new HttpError(400, 'INVALID_MEMBER', 'Choose another active member.');

    const now = nowIso();
    const id = `tr_${randomId(8)}`;
    db.prepare(`UPDATE manager_transfers SET status = 'cancelled', decided_at = ? WHERE mess_id = ? AND status = 'pending'`).run(now, membership.mess_id);
    db.prepare(`INSERT INTO manager_transfers (id, mess_id, from_user_id, to_user_id, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)`).run(id, membership.mess_id, user.id, toUserId, now);

    notifyUser({
      userId: toUserId,
      messId: membership.mess_id,
      type: 'manager_transfer',
      title: 'Manager handover request',
      body: `${user.fullName} invited you to become the manager of ${membership.mess_name}.`,
      linkPath: '/app/mess/transfer',
      alsoEmail: true,
    });
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.transfer_requested', targetType: 'user', targetId: toUserId });
    sendJson(res, 201, { ok: true, id });
  });

  router.post('/api/app/mess/transfer/respond', (req, res, body) => {
    const { user, membership } = requireMessMember(req);
    const decision = String(body.decision || '');
    const db = getDb();
    const tr = db.prepare(`SELECT * FROM manager_transfers WHERE mess_id = ? AND to_user_id = ? AND status = 'pending'`).get(membership.mess_id, user.id);
    if (!tr) throw new HttpError(404, 'NO_TRANSFER', 'No pending transfer invitation for you.');

    const now = nowIso();
    if (decision === 'accept') {
      withTransaction((tx) => {
        tx.prepare(`UPDATE manager_transfers SET status = 'accepted', decided_at = ? WHERE id = ?`).run(now, tr.id);
        tx.prepare(`UPDATE mess_memberships SET role = 'member', updated_at = ? WHERE mess_id = ? AND user_id = ?`).run(now, membership.mess_id, tr.from_user_id);
        tx.prepare(`UPDATE mess_memberships SET role = 'manager', updated_at = ? WHERE mess_id = ? AND user_id = ?`).run(now, membership.mess_id, user.id);
      });
      logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.transfer_accepted', targetType: 'user', targetId: tr.from_user_id });
    } else {
      db.prepare(`UPDATE manager_transfers SET status = 'declined', decided_at = ? WHERE id = ?`).run(now, tr.id);
    }
    sendJson(res, 200, { ok: true, decision });
  });

  // === MANAGER: CLOSE MESS (/app/mess/close) ===
  router.post('/api/app/mess/close', (req, res, body) => {
    const { user, membership } = requireManager(req);
    verifyStepUp(user.id, body.reauthPassword);
    const db = getDb();
    const activeCount = db.prepare(`SELECT COUNT(*) AS c FROM mess_memberships WHERE mess_id = ? AND status IN ('active', 'leaving')`).get(membership.mess_id).c;
    if (activeCount > 1) {
      throw new HttpError(400, 'NOT_SOLE_MEMBER', 'You can only close the mess when you are the sole remaining member.');
    }
    const now = nowIso();
    withTransaction((tx) => {
      tx.prepare(`UPDATE messes SET status = 'closed', closed_at = ?, updated_at = ? WHERE id = ?`).run(now, now, membership.mess_id);
      tx.prepare(`UPDATE mess_memberships SET status = 'left', updated_at = ? WHERE mess_id = ? AND status IN ('active', 'leaving')`).run(now, membership.mess_id);
      tx.prepare(`UPDATE mess_invites SET revoked_at = ? WHERE mess_id = ? AND revoked_at IS NULL`).run(now, membership.mess_id);
    });
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.closed', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, nextRoute: '/hub' });
  });

  // === RULES (/app/mess/rules) ===
  router.get('/api/app/mess/rules', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const latestVer = db.prepare('SELECT COALESCE(MAX(version), 1) AS v FROM mess_bill_rules WHERE mess_id = ?').get(membership.mess_id).v;
    const rules = db.prepare('SELECT * FROM mess_bill_rules WHERE mess_id = ? AND version = ? ORDER BY item_key').all(membership.mess_id, latestVer);
    const consents = db.prepare(`
      SELECT c.user_id, u.full_name, c.consented_at
      FROM mess_rule_consents c JOIN users u ON u.id = c.user_id
      WHERE c.mess_id = ? AND c.rule_version = ?
    `).all(membership.mess_id, latestVer);
    sendJson(res, 200, {
      version: latestVer,
      effectiveMonth: rules[0]?.effective_month || dhakaCurrentMonth(),
      isManager: membership.role === 'manager',
      hasConsented: consents.some((c) => c.user_id === user.id),
      rules,
      consents,
      settings: {
        noticeDaysBeforeLeave: membership.notice_days_before_leave,
        seatOverlapPolicy: membership.seat_overlap_policy,
        mealCutoffTime: membership.meal_cutoff_time,
      },
    });
  });

  router.post('/api/app/mess/rules', (req, res, body) => {
    const { user, membership } = requireManager(req);
    const items = Array.isArray(body.rules) ? body.rules : [];
    if (items.length === 0) throw new HttpError(400, 'EMPTY_RULES', 'Add at least one bill item rule.');
    const db = getDb();
    const nextVer = db.prepare('SELECT COALESCE(MAX(version), 0) AS v FROM mess_bill_rules WHERE mess_id = ?').get(membership.mess_id).v + 1;
    const effMonth = nextMonth(dhakaCurrentMonth());
    const now = nowIso();

    withTransaction((tx) => {
      const ins = tx.prepare(`
        INSERT INTO mess_bill_rules (
          id, mess_id, version, effective_month, item_name, item_key,
          charge_type, split_method, leave_policy, join_policy, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of items) {
        ins.run(
          randomId(8), membership.mess_id, nextVer, effMonth,
          String(r.itemName || 'Bill').slice(0, 40),
          String(r.itemKey || 'utility'),
          r.chargeType === 'usage' ? 'usage' : 'fixed',
          ['equal', 'seat', 'meal'].includes(r.splitMethod) ? r.splitMethod : 'equal',
          r.leavePolicy === 'prorated' ? 'prorated' : 'full_month',
          ['full_month', 'prorated', 'next_month'].includes(r.joinPolicy) ? r.joinPolicy : 'prorated',
          user.id, now
        );
      }
      if (body.settings) {
        tx.prepare(`UPDATE messes SET notice_days_before_leave = ?, seat_overlap_policy = ?, meal_cutoff_time = ?, updated_at = ? WHERE id = ?`)
          .run(
            Math.max(0, Math.min(60, Number(body.settings.noticeDaysBeforeLeave || 0))),
            body.settings.seatOverlapPolicy === 'mess_fund' ? 'mess_fund' : 'credit_old_member',
            String(body.settings.mealCutoffTime || '10:00').slice(0, 5),
            now, membership.mess_id
          );
      }
      tx.prepare(`INSERT INTO mess_rule_consents (id, mess_id, rule_version, user_id, consented_at) VALUES (?, ?, ?, ?, ?)`).run(randomId(8), membership.mess_id, nextVer, user.id, now);
    });

    const others = db.prepare(`SELECT user_id FROM mess_memberships WHERE mess_id = ? AND status IN ('active', 'leaving') AND user_id != ?`).all(membership.mess_id, user.id);
    for (const o of others) {
      notifyUser({
        userId: o.user_id,
        messId: membership.mess_id,
        type: 'rules_updated',
        title: `Mess rules v${nextVer} published`,
        body: `Applies starting ${effMonth}. Review and give your consent.`,
        linkPath: '/app/mess/rules',
      });
    }
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'rules.updated', metadata: { version: nextVer, effMonth } });
    sendJson(res, 200, { ok: true, version: nextVer, effectiveMonth: effMonth });
  });

  router.post('/api/app/mess/rules/consent', (req, res) => {
    const { user, membership } = requireMessMember(req);
    const db = getDb();
    const latestVer = db.prepare('SELECT COALESCE(MAX(version), 1) AS v FROM mess_bill_rules WHERE mess_id = ?').get(membership.mess_id).v;
    db.prepare(`INSERT OR IGNORE INTO mess_rule_consents (id, mess_id, rule_version, user_id, consented_at) VALUES (?, ?, ?, ?, ?)`)
      .run(randomId(8), membership.mess_id, latestVer, user.id, nowIso());
    sendJson(res, 200, { ok: true, version: latestVer });
  });

  // === MESS SECURITY (/app/mess/security — requires step-up re-auth!) ===
  router.get('/api/app/mess/security', (req, res) => {
    const { membership } = requireManager(req);
    const db = getDb();
    const members = db.prepare(`
      SELECT m.user_id, m.role, m.room_label, u.full_name, u.email
      FROM mess_memberships m JOIN users u ON u.id = m.user_id
      WHERE m.mess_id = ? AND m.status IN ('active', 'leaving')
    `).all(membership.mess_id);
    const invites = db.prepare(`
      SELECT id, expires_at, revoked_at, created_at FROM mess_invites WHERE mess_id = ? ORDER BY created_at DESC LIMIT 5
    `).all(membership.mess_id);
    const audits = db.prepare(`
      SELECT action, target_type, target_id, created_at FROM audit_logs WHERE mess_id = ? ORDER BY created_at DESC LIMIT 15
    `).all(membership.mess_id);
    sendJson(res, 200, { messCode: membership.mess_code, members, invites, audits });
  });

  router.post('/api/app/mess/security/password', (req, res, body) => {
    const { user, membership } = requireManager(req);
    verifyStepUp(user.id, body.reauthPassword);
    const newPassword = String(body.newMessPassword || '');
    validateNewPassword(newPassword);
    getDb().prepare('UPDATE messes SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(newPassword), nowIso(), membership.mess_id);
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.password_changed', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, message: 'Mess join password updated.' });
  });

  router.post('/api/app/mess/security/invite-rotate', (req, res, body) => {
    const { user, membership } = requireManager(req);
    verifyStepUp(user.id, body.reauthPassword);
    const now = nowIso();
    const raw = `INV-${randomId(16)}`;
    const exp = addMsIso(SECURITY.INVITE_DEFAULT_EXPIRY_MS);
    withTransaction((tx) => {
      tx.prepare(`UPDATE mess_invites SET revoked_at = ? WHERE mess_id = ? AND revoked_at IS NULL`).run(now, membership.mess_id);
      tx.prepare(`INSERT INTO mess_invites (id, mess_id, token_hash, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)`).run(randomId(10), membership.mess_id, sha256(raw), user.id, exp, now);
    });
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.invite_rotated', ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true, inviteLink: `/mess/join?invite=${raw}`, expiresAt: exp });
  });

  router.post('/api/app/mess/security/remove-member', (req, res, body) => {
    const { user, membership } = requireManager(req);
    verifyStepUp(user.id, body.reauthPassword);
    const targetUserId = String(body.userId || '');
    const reason = String(body.reason || 'Removed by manager').trim().slice(0, 160);
    if (!targetUserId || targetUserId === user.id) throw new HttpError(400, 'INVALID_TARGET', 'Choose another member to remove.');

    const now = nowIso();
    const resDb = getDb().prepare(`
      UPDATE mess_memberships SET status = 'removed', removed_at = ?, removal_reason = ?, updated_at = ?
      WHERE mess_id = ? AND user_id = ? AND status IN ('active', 'leaving')
    `).run(now, reason, now, membership.mess_id, targetUserId);
    if (resDb.changes === 0) throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member not found.');

    notifyUser({
      userId: targetUserId,
      messId: membership.mess_id,
      type: 'member_removed',
      title: `You were removed from ${membership.mess_name}`,
      body: `${reason}. Your historical account ledger remains available in Mess History.`,
      linkPath: '/hub',
      alsoEmail: true,
    });
    logAudit({ messId: membership.mess_id, actorUserId: user.id, action: 'mess.member_removed', targetType: 'user', targetId: targetUserId, metadata: { reason }, ipAddress: getClientIp(req) });
    sendJson(res, 200, { ok: true });
  });
}
