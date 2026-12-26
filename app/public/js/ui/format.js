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
