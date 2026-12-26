-- Isotope SQLite Schema (v2, normalized, strict constraints, integer paisa)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  phone TEXT,
  alt_phone TEXT,
  phone_verified INTEGER NOT NULL DEFAULT 0,
  password_hash TEXT,
  date_of_birth TEXT,
  address TEXT,
  permanent_address TEXT,
  blood_group TEXT,
  occupation TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  bio TEXT,
  photo_url TEXT,
  terms_accepted_at TEXT,
  terms_version TEXT,
  privacy_accepted_at TEXT,
  profile_complete INTEGER NOT NULL DEFAULT 0,
  guardian_email TEXT,
  guardian_consent_status TEXT NOT NULL DEFAULT 'not_required'
    CHECK (guardian_consent_status IN ('not_required', 'pending', 'approved')),
  guardian_consent_at TEXT,
  google_sub TEXT UNIQUE,
  passkey_credential_id TEXT UNIQUE,
  passkey_label TEXT,
  totp_secret TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  user_agent TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL,
  last_active_at TEXT NOT NULL,
  idle_expires_at TEXT NOT NULL,
  abs_expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS verification_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  target_email TEXT NOT NULL COLLATE NOCASE,
  purpose TEXT NOT NULL
    CHECK (purpose IN ('verify_email', 'reset_password', 'change_email', 'guardian_consent', 'step_up')),
  code_salt TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  invalidated_at TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vcodes_lookup ON verification_codes(target_email, purpose, created_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL,
  blocked_until TEXT
);

CREATE TABLE IF NOT EXISTS messes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  unique_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  closed_at TEXT,
  notice_days_before_leave INTEGER NOT NULL DEFAULT 0,
  seat_overlap_policy TEXT NOT NULL DEFAULT 'credit_old_member'
    CHECK (seat_overlap_policy IN ('credit_old_member', 'mess_fund')),
  meal_cutoff_time TEXT NOT NULL DEFAULT '10:00',
  payment_number TEXT DEFAULT '01711-000000',
  payment_method TEXT DEFAULT 'bKash',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mess_invites (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mess_bill_rules (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  effective_month TEXT NOT NULL,
  item_name TEXT NOT NULL,
  item_key TEXT NOT NULL,
  charge_type TEXT NOT NULL CHECK (charge_type IN ('fixed', 'usage')),
  split_method TEXT NOT NULL CHECK (split_method IN ('equal', 'seat', 'meal')),
  leave_policy TEXT NOT NULL CHECK (leave_policy IN ('full_month', 'prorated')),
  join_policy TEXT NOT NULL CHECK (join_policy IN ('full_month', 'prorated', 'next_month')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rules_mess_ver ON mess_bill_rules(mess_id, version);

CREATE TABLE IF NOT EXISTS mess_rule_consents (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  rule_version INTEGER NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consented_at TEXT NOT NULL,
  UNIQUE(mess_id, rule_version, user_id)
);

CREATE TABLE IF NOT EXISTS mess_memberships (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'manager')),
  room_label TEXT DEFAULT 'Room 1',
  seat_units REAL NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN (
    'pending', 'active', 'leaving', 'left', 'removed', 'declined', 'expired', 'cancelled'
  )),
  joined_at TEXT,
  last_reminded_at TEXT,
  leave_requested_at TEXT,
  leave_effective_date TEXT,
  leave_auto_release_at TEXT,
  removed_at TEXT,
  removal_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memberships_mess ON mess_memberships(mess_id, status);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON mess_memberships(user_id, status);
-- Security invariant: one active/leaving mess per user at any moment
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_active_mess
  ON mess_memberships(user_id) WHERE status IN ('active', 'leaving');
-- Security invariant: at most one pending join request per user
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_pending_mess
  ON mess_memberships(user_id) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS leave_requests (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  membership_id TEXT NOT NULL REFERENCES mess_memberships(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_day TEXT NOT NULL,
  rule_version_snapshot INTEGER NOT NULL,
  preview_due_paisa INTEGER NOT NULL DEFAULT 0,
  preview_fixed_paisa INTEGER NOT NULL DEFAULT 0,
  preview_credit_paisa INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'auto_released', 'cancelled')),
  auto_release_at TEXT NOT NULL,
  objection_note TEXT,
  manager_decided_by TEXT REFERENCES users(id),
  decided_at TEXT,
  notified_24h_at TEXT,
  notified_48h_at TEXT,
  final_bill_deadline TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_leave_mess_status ON leave_requests(mess_id, status);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billing_month TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('meals', 'utility', 'rent', 'bazar', 'deposit', 'adjustment')),
  title TEXT NOT NULL,
  amount_paisa INTEGER NOT NULL,
  payment_state TEXT NOT NULL DEFAULT 'due' CHECK (payment_state IN ('due', 'verifying', 'settled')),
  payment_method TEXT,
  tx_ref TEXT,
  paid_sent_at TEXT,
  verified_by TEXT REFERENCES users(id),
  verified_at TEXT,
  rejection_reason TEXT,
  adjustment_reason TEXT,
  is_locked INTEGER NOT NULL DEFAULT 0,
  dispute_note TEXT,
  dispute_status TEXT NOT NULL DEFAULT 'none' CHECK (dispute_status IN ('none', 'open', 'resolved')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_mess_month ON ledger_entries(mess_id, billing_month);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger_entries(user_id, mess_id);

CREATE TABLE IF NOT EXISTS mess_utility_bills (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  billing_month TEXT NOT NULL,
  title TEXT NOT NULL,
  amount_paisa INTEGER NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meals (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  meal_date TEXT NOT NULL,
  count REAL NOT NULL DEFAULT 0 CHECK (count >= 0),
  note TEXT,
  updated_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(mess_id, user_id, meal_date)
);
CREATE INDEX IF NOT EXISTS idx_meals_mess_date ON meals(mess_id, meal_date);

CREATE TABLE IF NOT EXISTS bazar_schedule (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  duty_date TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed INTEGER NOT NULL DEFAULT 0,
  UNIQUE(mess_id, duty_date)
);

CREATE TABLE IF NOT EXISTS manager_transfers (
  id TEXT PRIMARY KEY,
  mess_id TEXT NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  from_user_id TEXT NOT NULL REFERENCES users(id),
  to_user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at TEXT NOT NULL,
  decided_at TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mess_id TEXT REFERENCES messes(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_path TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, created_at);

CREATE TABLE IF NOT EXISTS dev_outbox_emails (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  preview_code_or_link TEXT,
  body_text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  mess_id TEXT,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  metadata_json TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_mess ON audit_logs(mess_id, created_at);
