/* ISOLATED DEVELOPMENT-ONLY EXTRA DEMO SEED (SAFE TO DELETE BEFORE LAUNCH)
 * Adds a second active mess (BLUE-26 · Blue Nest) with 1 Manager + 1 Member
 * so developers can test multi-mess switching, join/leave, and role flows locally.
 * Never loaded in production (IS_PROD === true).
 */
import { hashPassword, randomId } from '../utils/crypto.js';
import { nowIso, dhakaCurrentMonth } from '../utils/time-and-validation.js';
import { SECURITY } from '../config.js';

export function seedDevExtraMess(tx) {
  const exists = tx.prepare('SELECT id FROM messes WHERE unique_code = ?').get('BLUE-26');
  if (exists) return;

  const now = nowIso();
  const month = dhakaCurrentMonth();

  const uFarhan = 'u_blue_mgr';
  const uNadia = 'u_blue_mem';
  const mBlue = 'm_blue';

  const insertUser = tx.prepare(`
    INSERT OR IGNORE INTO users (
      id, full_name, email, email_verified, phone, phone_verified,
      password_hash, date_of_birth, terms_accepted_at, terms_version,
      privacy_accepted_at, profile_complete, guardian_consent_status,
      created_at, updated_at
    ) VALUES (?, ?, ?, 1, ?, 1, ?, ?, ?, ?, ?, 1, 'not_required', ?, ?)
  `);
  insertUser.run(uFarhan, 'Farhan Kabir', 'farhan@isotope.local', '01811-223344', hashPassword('blue nest manager 2026'), '1999-05-11', now, SECURITY.TERMS_VERSION, now, now, now);
  insertUser.run(uNadia, 'Nadia Islam', 'nadia@isotope.local', '01911-334455', hashPassword('nadia blue nest 2026'), '2001-09-22', now, SECURITY.TERMS_VERSION, now, now, now);

  tx.prepare(`
    INSERT INTO messes (
      id, name, unique_code, password_hash, created_by, status,
      notice_days_before_leave, seat_overlap_policy, meal_cutoff_time,
      payment_number, payment_method, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'active', 7, 'credit_old_member', '10:00', '01811-223344', 'bKash', ?, ?)
  `).run(mBlue, 'Blue Nest', 'BLUE-26', hashPassword('bluenest-join-2026'), uFarhan, now, now);

  const insertMem = tx.prepare(`
    INSERT INTO mess_memberships (
      id, mess_id, user_id, role, room_label, seat_units, status, joined_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, 'active', ?, ?, ?)
  `);
  insertMem.run('mem_blue_mgr', mBlue, uFarhan, 'manager', 'Room A', now, now, now);
  insertMem.run('mem_blue_mem', mBlue, uNadia, 'member', 'Room B', now, now, now);

  const insertRule = tx.prepare(`
    INSERT INTO mess_bill_rules (
      id, mess_id, version, effective_month, item_name, item_key,
      charge_type, split_method, leave_policy, join_policy, created_by, created_at
    ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRule.run(randomId(8), mBlue, month, 'Seat rent', 'rent', 'fixed', 'seat', 'full_month', 'prorated', uFarhan, now);
  insertRule.run(randomId(8), mBlue, month, 'Utility', 'utility', 'fixed', 'equal', 'full_month', 'prorated', uFarhan, now);
  insertRule.run(randomId(8), mBlue, month, 'Meals', 'meals', 'usage', 'meal', 'prorated', 'prorated', uFarhan, now);
  insertRule.run(randomId(8), mBlue, month, 'Your bazar', 'bazar', 'usage', 'meal', 'prorated', 'prorated', uFarhan, now);

  const insertLedger = tx.prepare(`
    INSERT INTO ledger_entries (
      id, mess_id, user_id, billing_month, category, title, amount_paisa,
      payment_state, payment_method, is_locked, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `);
  insertLedger.run('l_blue_n_rent', mBlue, uNadia, month, 'rent', 'Seat rent', 400000, 'settled', 'bKash', uFarhan, now, now);
  insertLedger.run('l_blue_n_util', mBlue, uNadia, month, 'utility', 'Utility share', 55000, 'due', null, uFarhan, now, now);
  insertLedger.run('l_blue_n_meals', mBlue, uNadia, month, 'meals', 'Meals (30 meals)', 165000, 'due', null, uFarhan, now, now);
}
