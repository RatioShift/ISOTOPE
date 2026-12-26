/* Asia/Dhaka date & money helpers — all authoritative server time & paisa math live here */
import { TIMEZONE } from '../config.js';

export function nowIso() {
  return new Date().toISOString();
}

export function addMsIso(ms, from = Date.now()) {
  return new Date(from + ms).toISOString();
}

export function dhakaDateParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return parts;
}

export function dhakaToday() {
  const p = dhakaDateParts();
  return `${p.year}-${p.month}-${p.day}`;
}

export function dhakaCurrentMonth() {
  const p = dhakaDateParts();
  return `${p.year}-${p.month}`;
}

export function nextMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function tenthOfNextMonth(dateStr) {
  return `${nextMonth(dateStr.slice(0, 7))}-10`;
}

export function endOfDhakaDayIso(dateStr) {
  // Asia/Dhaka is UTC+06:00 (no DST)
  return new Date(`${dateStr}T23:59:59+06:00`).toISOString();
}

export function computeAge(dobStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dobStr || ''))) return null;
  const [by, bm, bd] = dobStr.split('-').map(Number);
  const today = dhakaDateParts();
  const ty = Number(today.year);
  const tm = Number(today.month);
  const td = Number(today.day);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

export function isValidDateStr(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const e = email.trim();
  return e.length >= 5 && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function normalizePhone(phone) {
  let n = String(phone || '').replace(/[\s\-()]/g, '').trim();
  if (n.startsWith('+880')) n = '0' + n.slice(4);
  else if (n.startsWith('880') && n.length === 13) n = '0' + n.slice(3);
  return n;
}

export function isValidPhone(phone) {
  // Strict Bangladesh mobile number validation: 013–019 followed by 8 digits (11 total)
  const n = normalizePhone(phone);
  return /^01[3-9]\d{8}$/.test(n);
}

export function normalizeMessCode(code) {
  return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function toPaisa(taka) {
  const num = Number(taka);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function splitEqualPaisa(totalPaisa, count) {
  if (count <= 0) return [];
  const base = Math.floor(totalPaisa / count);
  const rem = totalPaisa - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < rem ? 1 : 0));
}
