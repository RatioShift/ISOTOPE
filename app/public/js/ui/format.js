/* Formatting & safe escaping — follows Section 6.5 (en-IN lakh grouping, ৳ no space, U+2212 minus) */
const intFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const decFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatTaka(paisa, { forceDecimals = false, showMinusSpace = false } = {}) {
  const num = Number(paisa || 0) / 100;
  const abs = Math.abs(num);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.001;
  const formatted = (!forceDecimals && isWhole) ? intFmt.format(Math.round(abs)) : decFmt.format(abs);
  if (num < 0) return `${showMinusSpace ? '− ' : '−'}৳${formatted}`;
  return `৳${formatted}`;
}

export function formatNumberPlain(paisa, { forceDecimals = false } = {}) {
  const abs = Math.abs(Number(paisa || 0) / 100);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.001;
  return (!forceDecimals && isWhole) ? intFmt.format(Math.round(abs)) : decFmt.format(abs);
}

export function formatMeals(count) {
  const n = Number(count || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function formatMonthName(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return 'December 2026';
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function formatShortMonth(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return 'December';
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

export function formatDate(isoOrDate) {
  if (!isoOrDate) return '—';
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T00:00:00+06:00`) : new Date(isoOrDate);
  return d.toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* Global DRY client-side validators (mirror server rules) */
export function normalizeBdPhone(raw) {
  let n = String(raw || '').replace(/[\s\-()]/g, '').trim();
  if (n.startsWith('+880')) n = '0' + n.slice(4);
  else if (n.startsWith('880') && n.length === 13) n = '0' + n.slice(3);
  return n;
}

export function validateClientFields({ fullName, email, phone, dateOfBirth } = {}) {
  if (fullName !== undefined) {
    const n = String(fullName || '').replace(/\s+/g, ' ').trim();
    if (n.length < 2 || n.length > 80) return 'Enter your full name (2–80 characters).';
    if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(n)) {
      return 'Use letters only for your name (no numbers or special symbols).';
    }
  }
  if (email !== undefined) {
    const e = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return 'Enter a valid email address.';
  }
  if (phone !== undefined) {
    const p = normalizeBdPhone(phone);
    if (!/^01[3-9]\d{8}$/.test(p)) return 'Enter a valid Bangladesh mobile number (013–019, 11 digits).';
  }
  if (dateOfBirth !== undefined) {
    const dob = String(dateOfBirth || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      return 'Enter a valid date of birth (DD / MM / YYYY).';
    }
    const d = new Date(`${dob}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dob) {
      return 'Enter a real calendar date of birth.';
    }
    const age = (Date.now() - d.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);
    if (age < 5 || age > 120) {
      return 'Please check your date of birth.';
    }
  }
  return null;
}
