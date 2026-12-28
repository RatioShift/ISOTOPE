/* Idempotent seed matching Isotope Design System HTML mockups (Green House · December 2026) */
import { getDb, withTransaction } from './index.js';
import { hashPassword, sha256, randomId } from '../utils/crypto.js';
import { nowIso, dhakaCurrentMonth, addMsIso } from '../utils/time-and-validation.js';
import { SECURITY, IS_PROD } from '../config.js';
import { seedDevExtraMess } from './dev-seed-extra.js';

export function seedIfEmpty() {
  const db = getDb();
  const existing = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (existing.c > 0) return false;

  const now = nowIso();
  const month = dhakaCurrentMonth(); // '2026-12' in current clock

  withTransaction((tx) => {
    const insertUser = tx.prepare(`
      INSERT INTO users (
        id, full_name, email, email_verified, phone, phone_verified,
        password_hash, date_of_birth, terms_accepted_at, terms_version,
        privacy_accepted_at, profile_complete, guardian_consent_status,
        created_at, updated_at
      ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, 1, 'not_required', ?, ?)
    `);

    // Demo users
    const uYou = 'u_you';
    const uSajid = 'u_sajid';
    const uRakib = 'u_rakib';
    const uNayeem = 'u_nayeem';
    const uTanvir = 'u_tanvir';
    const uNew = 'u_new';
    const uTarek = 'u_tarek';

    insertUser.run(uYou, 'You (Rafiq)', 'you@isotope.local', '01711-223344', 1, hashPassword('my mess password 2026'), '2001-04-12', now, SECURITY.TERMS_VERSION, now, now, now);
    insertUser.run(uSajid, 'Sajid', 'sajid@isotope.local', '01711-000000', 1, hashPassword('green house manager 2026'), '1999-08-19', now, SECURITY.TERMS_VERSION, now, now, now);
    insertUser.run(uRakib, 'Rakib', 'rakib@isotope.local', '01712-334455', 0, hashPassword('rakib green house 2026'), '2000-11-05', now, SECURITY.TERMS_VERSION, now, now, now);
    insertUser.run(uNayeem, 'Nayeem', 'nayeem@isotope.local', '01713-445566', 0, hashPassword('nayeem green house 2026'), '2002-02-20', now, SECURITY.TERMS_VERSION, now, now, now);
    insertUser.run(uTanvir, 'Tanvir', 'tanvir@isotope.local', '01714-556677', 0, hashPassword('tanvir green house 2026'), '2001-09-14', now, SECURITY.TERMS_VERSION, now, now, now);
    insertUser.run(uNew, 'Farhan', 'new@isotope.local', '01715-667788', 0, hashPassword('new member account 2026'), '2003-01-25', now, SECURITY.TERMS_VERSION, now, now, now);
    insertUser.run(uTarek, 'Tarek', 'tarek@isotope.local', '01716-778899', 0, hashPassword('tarek pending join 2026'), '2002-06-30', now, SECURITY.TERMS_VERSION, now, now, now);

    // Mess 1: Green House (active)
    const mGreen = 'm_green';
    const mRose = 'm_rose';
    tx.prepare(`
      INSERT INTO messes (
        id, name, unique_code, password_hash, created_by, status,
        notice_days_before_leave, seat_overlap_policy, meal_cutoff_time,
        payment_number, payment_method, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'active', 0, 'credit_old_member', '10:00', '01711-000000', 'bKash', ?, ?)
    `).run(mGreen, 'Green House', 'GREEN-26', hashPassword('greenhouse-join-2026'), uSajid, now, now);

    // Mess 2: Rose Villa (historical closed mess for You's Mess History)
    tx.prepare(`
      INSERT INTO messes (
        id, name, unique_code, password_hash, created_by, status, closed_at,
        notice_days_before_leave, seat_overlap_policy, meal_cutoff_time,
        payment_number, payment_method, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'closed', ?, 15, 'credit_old_member', '09:30', '01811-111222', 'bKash', ?, ?)
    `).run(mRose, 'Rose Villa', 'ROSE-25', hashPassword('rosevilla-closed-2025'), uSajid, '2026-10-31T18:00:00.000Z', '2026-06-01T06:00:00.000Z', now);

    // Invite link for Green House
    tx.prepare(`
      INSERT INTO mess_invites (id, mess_id, token_hash, created_by, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('inv_green_1', mGreen, sha256('GREEN26-INVITE'), uSajid, addMsIso(SECURITY.INVITE_DEFAULT_EXPIRY_MS), now);

    // Default bill rules (version 1) for Green House
    const insertRule = tx.prepare(`
      INSERT INTO mess_bill_rules (
        id, mess_id, version, effective_month, item_name, item_key,
        charge_type, split_method, leave_policy, join_policy, created_by, created_at
      ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertRule.run('r_1', mGreen, month, 'Seat rent', 'rent', 'fixed', 'seat', 'full_month', 'prorated', uSajid, now);
    insertRule.run('r_2', mGreen, month, 'Utility', 'utility', 'fixed', 'equal', 'full_month', 'prorated', uSajid, now);
    insertRule.run('r_3', mGreen, month, 'Meals', 'meals', 'usage', 'meal', 'prorated', 'prorated', uSajid, now);
    insertRule.run('r_4', mGreen, month, 'Your bazar', 'bazar', 'usage', 'meal', 'prorated', 'prorated', uSajid, now);

    // Memberships
    const insertMem = tx.prepare(`
      INSERT INTO mess_memberships (
        id, mess_id, user_id, role, room_label, seat_units, status, joined_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `);
    insertMem.run('mem_you', mGreen, uYou, 'member', 'Room 2', 'active', '2026-11-01T00:00:00Z', now, now);
    insertMem.run('mem_sajid', mGreen, uSajid, 'manager', 'Room 1', 'active', '2026-08-01T00:00:00Z', now, now);
    insertMem.run('mem_rakib', mGreen, uRakib, 'member', 'Room 2', 'active', '2026-09-01T00:00:00Z', now, now);
    insertMem.run('mem_nayeem', mGreen, uNayeem, 'member', 'Room 3', 'active', '2026-10-01T00:00:00Z', now, now);
    insertMem.run('mem_tanvir', mGreen, uTanvir, 'member', 'Room 3', 'active', '2026-10-01T00:00:00Z', now, now);
    // Pending join request for Manager approval screen
    insertMem.run('mem_tarek', mGreen, uTarek, 'member', 'Pending', 'pending', null, addMsIso(-3 * 3600 * 1000), now);
    // Historical membership in Rose Villa for You
    insertMem.run('mem_you_rose', mRose, uYou, 'member', 'Room 4', 'left', '2026-06-01T00:00:00Z', '2026-06-01T00:00:00Z', '2026-10-31T18:00:00Z');

    // Rule consents
    const insertConsent = tx.prepare(`
      INSERT INTO mess_rule_consents (id, mess_id, rule_version, user_id, consented_at)
      VALUES (?, ?, 1, ?, ?)
    `);
    for (const uid of [uYou, uSajid, uRakib, uNayeem, uTanvir]) {
      insertConsent.run(randomId(8), mGreen, uid, now);
    }

    // Utility bills for Green House (matching HTML mockup: 1440 + 1480 + 230 = 3150 / 5 = 630)
    const insertBill = tx.prepare(`
      INSERT INTO mess_utility_bills (id, mess_id, billing_month, title, amount_paisa, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertBill.run('ub_1', mGreen, month, 'Electricity', 144000, uSajid, now);
    insertBill.run('ub_2', mGreen, month, 'Gas and water', 148000, uSajid, now);
    insertBill.run('ub_3', mGreen, month, 'Waste and other', 23000, uSajid, now);

    // Ledger entries (exact match with HTML design: You = 2410.40 + 630 - 700 = 2340.40)
    const insertLedger = tx.prepare(`
      INSERT INTO ledger_entries (
        id, mess_id, user_id, billing_month, category, title, amount_paisa,
        payment_state, payment_method, paid_sent_at, verified_by, verified_at,
        is_locked, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // You (46 meals × 52.40 = 2410.40 Due, Utility 630 Due, Seat rent 3500 Paid, Bazar -700 Credited)
    insertLedger.run('l_you_meals', mGreen, uYou, month, 'meals', 'Meals (46 meals)', 241040, 'due', null, null, null, null, 0, uSajid, now, now);
    insertLedger.run('l_you_util', mGreen, uYou, month, 'utility', 'Utility share', 63000, 'due', null, null, null, null, 0, uSajid, now, now);
    insertLedger.run('l_you_rent', mGreen, uYou, month, 'rent', 'Seat rent', 350000, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_you_bazar', mGreen, uYou, month, 'bazar', 'Egg and rice bazar', -70000, 'settled', 'bazar', now, uSajid, now, 0, uYou, now, now);

    // Sajid (Complete: 4/4 settled)
    insertLedger.run('l_saj_meals', mGreen, uSajid, month, 'meals', 'Meals (62 meals)', 324880, 'settled', 'cash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_saj_util', mGreen, uSajid, month, 'utility', 'Utility share', 63000, 'settled', 'cash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_saj_rent', mGreen, uSajid, month, 'rent', 'Seat rent', 350000, 'settled', 'cash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_saj_bazar', mGreen, uSajid, month, 'bazar', 'Fish and vegetables', -120000, 'settled', 'bazar', now, uSajid, now, 0, uSajid, now, now);

    // Rakib (Complete: 4/4 settled)
    insertLedger.run('l_rak_meals', mGreen, uRakib, month, 'meals', 'Meals (54 meals)', 282960, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_rak_util', mGreen, uRakib, month, 'utility', 'Utility share', 63000, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_rak_rent', mGreen, uRakib, month, 'rent', 'Seat rent', 350000, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_rak_bazar', mGreen, uRakib, month, 'bazar', 'Chicken and oil', -85000, 'settled', 'bazar', now, uSajid, now, 0, uRakib, now, now);

    // Nayeem (Verifying: meals + utility verifying, rent + bazar settled)
    insertLedger.run('l_nay_meals', mGreen, uNayeem, month, 'meals', 'Meals (0 meals)', 0, 'verifying', 'bKash', now, null, null, 0, uSajid, now, now);
    insertLedger.run('l_nay_util', mGreen, uNayeem, month, 'utility', 'Utility share', 63000, 'verifying', 'bKash', now, null, null, 0, uSajid, now, now);
    insertLedger.run('l_nay_rent', mGreen, uNayeem, month, 'rent', 'Seat rent', 350000, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_nay_bazar', mGreen, uNayeem, month, 'bazar', 'Rice sack', -50000, 'settled', 'bazar', now, uSajid, now, 0, uNayeem, now, now);

    // Tanvir (3 of 4 complete: utility due)
    insertLedger.run('l_tan_meals', mGreen, uTanvir, month, 'meals', 'Meals (48 meals)', 251520, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_tan_util', mGreen, uTanvir, month, 'utility', 'Utility share', 63000, 'due', null, null, null, null, 0, uSajid, now, now);
    insertLedger.run('l_tan_rent', mGreen, uTanvir, month, 'rent', 'Seat rent', 350000, 'settled', 'bKash', now, uSajid, now, 0, uSajid, now, now);
    insertLedger.run('l_tan_bazar', mGreen, uTanvir, month, 'bazar', 'Spices and dal', -45000, 'settled', 'bazar', now, uSajid, now, 0, uTanvir, now, now);

    // Historical ledger for You in Rose Villa (2026-10, locked)
    insertLedger.run('l_rose_rent', mRose, uYou, '2026-10', 'rent', 'Seat rent (Oct 2026)', 320000, 'settled', 'bKash', '2026-10-05T10:00:00Z', uSajid, '2026-10-05T12:00:00Z', 1, uSajid, '2026-10-01T00:00:00Z', '2026-10-05T12:00:00Z');
    insertLedger.run('l_rose_util', mRose, uYou, '2026-10', 'utility', 'Utility share (Oct 2026)', 58000, 'settled', 'bKash', '2026-10-12T10:00:00Z', uSajid, '2026-10-12T14:00:00Z', 1, uSajid, '2026-10-01T00:00:00Z', '2026-10-12T14:00:00Z');
    insertLedger.run('l_rose_meals', mRose, uYou, '2026-10', 'meals', 'Meals (42 meals)', 210000, 'settled', 'bKash', '2026-10-30T10:00:00Z', uSajid, '2026-10-30T15:00:00Z', 1, uSajid, '2026-10-01T00:00:00Z', '2026-10-30T15:00:00Z');
    insertLedger.run('l_rose_bazar', mRose, uYou, '2026-10', 'bazar', 'Final bazar credit', -60000, 'settled', 'bazar', '2026-10-25T10:00:00Z', uSajid, '2026-10-25T16:00:00Z', 1, uYou, '2026-10-25T10:00:00Z', '2026-10-25T16:00:00Z');

    // Meals for December 2026: You = 46 meals (matches mockup calendar!)
    const youDays = [
      2, 2, 1, 2, 3, 2, 2, 2, 1, 2, 3, 2, 2, 2, 2, 2, 1, 3, 2, 2, 2, 2, 2, 2, 3, 2
    ];
    // sum of youDays = 53, trim cleanly to 46 so meal totals are exact
    const youAdjusted = [
      2, 2, 1, 2, 2, 2, 1, 2, 1, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1, 2, 2, 1, 2, 2
    ]; // sum = 46!
    const insertMeal = tx.prepare(`
      INSERT INTO meals (id, mess_id, user_id, meal_date, count, updated_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    let sumYou = 0;
    youAdjusted.forEach((cnt, idx) => {
      const day = String(idx + 1).padStart(2, '0');
      sumYou += cnt;
      insertMeal.run(`ml_you_${day}`, mGreen, uYou, `${month}-${day}`, cnt, uYou, now, now);
    });
    // Aggregate meals for others so total = 210 (Sajid 62, Rakib 54, Tanvir 48)
    insertMeal.run('ml_saj_sum', mGreen, uSajid, `${month}-01`, 62, uSajid, now, now);
    insertMeal.run('ml_rak_sum', mGreen, uRakib, `${month}-01`, 54, uRakib, now, now);
    insertMeal.run('ml_tan_sum', mGreen, uTanvir, `${month}-01`, 48, uTanvir, now, now);

    // Bazar duty schedule
    const insertDuty = tx.prepare(`
      INSERT INTO bazar_schedule (id, mess_id, duty_date, user_id, completed)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertDuty.run('bz_1', mGreen, `${month}-26`, uRakib, 0);
    insertDuty.run('bz_2', mGreen, `${month}-27`, uYou, 0);
    insertDuty.run('bz_3', mGreen, `${month}-28`, uTanvir, 0);
    insertDuty.run('bz_4', mGreen, `${month}-29`, uSajid, 0);

    // Initial notifications
    const insertNotif = tx.prepare(`
      INSERT INTO notifications (id, user_id, mess_id, type, title, body, link_path, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertNotif.run('n_1', uYou, mGreen, 'bazar_turn', 'Tomorrow is your bazar turn', '27 Dec · Green House bazar rotation.', '/app/calendar', now);
    insertNotif.run('n_2', uYou, mGreen, 'due_reminder', 'December bill due in 5 days', '৳2,340.40 remaining (Meals + Utility − Bazar).', '/app/home', now);
    insertNotif.run('n_3', uSajid, mGreen, 'join_request', 'New join request from Tarek', 'Review and approve or decline Tarek.', '/app/mess/requests', now);
    insertNotif.run('n_4', uSajid, mGreen, 'payment_sent', 'Nayeem sent Utility payment', '৳630 via bKash · waiting for your verification.', '/app/mess', now);

    // Extra isolated development mess (Blue Nest · BLUE-26)
    if (!IS_PROD) {
      seedDevExtraMess(tx);
    }
  });

  return true;
}
