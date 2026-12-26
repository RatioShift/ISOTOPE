/* Central configuration — single source of truth for security & business constants */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(__dirname, '..');
export const PUBLIC_DIR = path.join(APP_ROOT, 'public');
export const DATA_DIR = path.join(__dirname, 'data');
export const IS_PROD = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
export const IS_VERCEL = Boolean(process.env.VERCEL);
export const APP_ENV = process.env.ISOTOPE_ENV || (IS_PROD ? 'production' : 'development');
export const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyBfhHm2mK2HK8WT7_BC_FXWQfa2iLzgvKM';
export const DB_PATH = process.env.ISOTOPE_DB_PATH
  || (IS_VERCEL
    ? '/tmp/isotope.db'
    : path.join(DATA_DIR, APP_ENV === 'production' ? 'isotope.prod.db' : 'isotope.dev.db'));
export const PORT = Number(process.env.PORT || 3000);
export const HOST = process.env.HOST || '127.0.0.1';
export const TIMEZONE = 'Asia/Dhaka';

export const SECURITY = {
  SESSION_COOKIE: 'isotope_sid',
  SESSION_IDLE_MS: 14 * 24 * 60 * 60 * 1000,   // 14 days
  SESSION_ABS_MS: 30 * 24 * 60 * 60 * 1000,    // 30 days
  PASSWORD_MIN_LEN: 8,                         // Standard 8+ chars with mixed types
  PASSWORD_MAX_LEN: 128,
  CODE_LENGTH: 6,
  CODE_EXPIRY_MS: 3 * 60 * 1000,               // 3 minutes
  CODE_RESEND_COOLDOWN_MS: 60 * 1000,          // 60 seconds
  CODE_MAX_PER_HOUR: 5,
  CODE_MAX_ATTEMPTS: 5,
  GUARDIAN_LINK_EXPIRY_MS: 24 * 60 * 60 * 1000,// 24 hours
  UNVERIFIED_PURGE_MS: 24 * 60 * 60 * 1000,    // 24 hours
  PENDING_EXPIRE_MS: 7 * 24 * 60 * 60 * 1000,  // 7 days
  PENDING_REMIND_COOLDOWN_MS: 24 * 60 * 60 * 1000, // 24 hours
  LEAVE_AUTO_RELEASE_MS: 72 * 60 * 60 * 1000,  // 72 hours
  INVITE_DEFAULT_EXPIRY_MS: 7 * 24 * 60 * 60 * 1000,
  TERMS_VERSION: '2026-12-26',
  MIN_ADULT_AGE: 18,
};

/* Common leaked/weak passwords rejected even if they meet length & mix rules */
export const COMMON_WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password1',
  'password123',
  'p@ssword1',
  'qwerty123',
  'qwerty1234',
  'abc12345',
  'admin123',
  'welcome1',
  'iloveyou1',
  'bangladesh1',
  '123456789012345',
  '1234567890123456',
  'password1234567',
  'password12345678',
  'qwertyuiopasdfg',
  'letmein12345678',
  'iloveyou1234567',
  '000000000000000',
  'aaaaaaaaaaaaaaa',
  'bangladesh12345',
  'isotopemess2026',
  'correcthorsebatterystaple',
]);
