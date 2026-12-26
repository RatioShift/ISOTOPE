# Isotope Data Structure Tree & Environment Isolation

সর্বশেষ আপডেট: ২৬ ডিসেম্বর ২০২৬ (Auth, Onboarding & Main App Shell v1)

## ১. এনভায়রনমেন্ট আইসোলেশন (Dev বনাম Test বনাম Prod)

ডেভেলপমেন্টের ডেমো ডেটা কখনোই প্রোডাকশন ডেটার সাথে মিশবে না:

| এনভায়রনমেন্ট | কমান্ড / ফ্ল্যাগ | SQLite ফাইল | অটো-সিড (`seedIfEmpty`) | Dev Outbox (`/api/dev/outbox`) |
| --- | --- | --- | --- | --- |
| **Development** | `npm start` (ডিফল্ট) | `app/server/data/isotope.dev.db` | চালু | চালু |
| **Test** | `npm test` | অস্থায়ী OS temp ফাইল (শেষ হলে মুছে যায়) | চালু | চালু |
| **Production** | `NODE_ENV=production node server/index.js` | `app/server/data/isotope.prod.db` | **সম্পূর্ণ বন্ধ** | **সম্পূর্ণ বন্ধ (404)** |

কাস্টম পাথ চাইলে `ISOTOPE_DB_PATH` এনভায়রনমেন্ট ভেরিয়েবল সেট করা যাবে।

## ২. বর্তমান ডাটাবেস স্ট্রাকচার ট্রি (`schema.sql`)

```text
Isotope Database (SQLite WAL · PRAGMA foreign_keys = ON · integer paisa · Asia/Dhaka)
├── Identity & Auth
│   ├── users                    # প্রোফাইল (নাম, BD মোবাইল, alt_phone, DOB, ঠিকানা, ব্লাড গ্রুপ, জরুরি যোগাযোগ)
│   │                            #   + email_verified, google_sub, passkey_credential_id, totp_secret, totp_enabled
│   ├── sessions                 # SHA-256 হ্যাশড সেশন ID, CSRF টোকেন, 14d idle / 30d absolute মেয়াদ
│   ├── verification_codes       # ইউনিফায়েড ৬-সংখ্যার OTP ও টোকেন ইঞ্জিন (verify_email, reset_password, change_email, guardian_consent, step_up)
│   └── rate_limits              # IP ও identifier ভিত্তিক ১৫ মিনিটের rate-limit ও block কাউন্টার
│
├── Mess & Membership
│   ├── messes                   # মেসের নাম, ইউনিক কোড, join password hash, payment info, policy defaults
│   ├── mess_invites             # মেয়াদসহ password-free invite token (SHA-256 হ্যাশড)
│   ├── mess_bill_rules          # ভার্সনকৃত বিল নিয়ম (fixed/usage, equal/seat/meal, leave/join policy)
│   ├── mess_rule_consents       # কোন সদস্য কোন রুল ভার্সনে সম্মতি দিয়েছেন
│   ├── mess_memberships         # active/leaving/pending/left/removed/declined/expired
│   │                            #   🔒 partial UNIQUE index: uq_user_active_mess (১টি active)
│   │                            #   🔒 partial UNIQUE index: uq_user_pending_mess (১টি pending)
│   ├── leave_requests           # ৭২ ঘণ্টা auto-release, শেষ দিন স্ন্যাপশট, manager objection note
│   └── manager_transfers        # নতুন ম্যানেজার গ্রহণ করলে কার্যকর
│
├── Accounting & Meals (integer paisa)
│   ├── ledger_entries           # meals, utility, rent, bazar, deposit, adjustment (due/verifying/settled + dispute)
│   ├── mess_utility_bills       # মাসিক ইউটিলিটি বিল ব্রেকডাউন
│   ├── meals                    # (mess_id, user_id, meal_date) UNIQUE দৈনিক মিল সংখ্যা
│   └── bazar_schedule           # (mess_id, duty_date) UNIQUE বাজারের পালা
│
└── Comms, Audit & Local Dev
    ├── notifications            # ইন-অ্যাপ নোটিফিকেশন (read_at ট্র্যাকিংসহ)
    ├── audit_logs               # নিরাপত্তা ও সংবেদনশীল কাজের অপরিবর্তনীয় লগ
    └── dev_outbox_emails        # শুধু লোকালে OTP/লিংক দেখার জন্য (production-এ ব্যবহৃত নয়)
```

## ৩. ভবিষ্যতে নতুন মডিউল কোথায় যুক্ত হবে
- `bazar_items` (বাজারের আইটেমভিত্তিক লিস্ট ও দাম → `ledger_entries`-এ লিংক)
- `receipts` (রসিদের ছবির মেটাডেটা ও SHA-256 হ্যাশ)
- `payment_transactions` (আংশিক পেমেন্ট ও প্রতিটি ট্রানজেকশনের আলাদা অডিট ইতিহাস)
- `month_locks` (মাস বন্ধ হলে lock ও সংশোধন ইতিহাস)
