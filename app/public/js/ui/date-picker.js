/* Shared DRY Isotope Floating 3-Column Date Picker (DD / MM / YYYY)
 * Reused across Signup, Complete Profile (DOB), and Leave Mess (Last Day).
 */
import { esc } from './format.js';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function renderDatePicker({
  idPrefix = 'su-dob',
  label = 'Date of birth',
  value = '',
  help = 'Type DD / MM (e.g. 4 → April) / YYYY, or scroll above.',
  mode = 'dob',
  required = true,
} = {}) {
  const [sy = '', sm = '', sd = ''] = (value || '').split('-');
  const mIdx = Number(sm) - 1;
  const monthBadge = (mIdx >= 0 && mIdx < 12) ? MONTHS_SHORT[mIdx] : '';
  const currentYear = new Date().getFullYear();
  const years = mode === 'future'
    ? Array.from({ length: 4 }, (_, i) => currentYear + i)
    : Array.from({ length: 90 }, (_, i) => currentYear - 5 - i);
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const reqAttr = required ? 'required' : '';

  return `<div class="field-group">
    <label class="field-label" for="${idPrefix}-day" style="padding-left:2px;">${esc(label)}</label>
    <div class="dob-composite" id="${idPrefix}-composite">
      <div class="dob-field-wrap">
        <input class="iso-field text-center num" id="${idPrefix}-day" type="text" inputmode="numeric" maxlength="2" placeholder="DD" value="${esc(sd)}" autocomplete="off" aria-label="Day" ${reqAttr}>
        <div class="dob-popover" id="${idPrefix}-pop-d" hidden role="listbox" aria-label="Day list">
          ${days.map((d) => `<button type="button" class="dob-pop-item num" data-val="${String(d).padStart(2, '0')}" aria-selected="${Number(sd) === d}">${String(d).padStart(2, '0')}</button>`).join('')}
        </div>
      </div>
      <div class="dob-field-wrap">
        <div class="dob-mm-wrap">
          <input class="iso-field num" id="${idPrefix}-month" type="text" inputmode="numeric" maxlength="2" placeholder="MM" value="${esc(sm)}" autocomplete="off" aria-label="Month (1–12)" ${reqAttr}>
          <span class="dob-mm-badge" id="${idPrefix}-mbadge" ${monthBadge ? '' : 'hidden'}>${esc(monthBadge)}</span>
        </div>
        <div class="dob-popover dob-popover--wide" id="${idPrefix}-pop-m" hidden role="listbox" aria-label="Month list">
          ${MONTHS.map((m, idx) => `<button type="button" class="dob-pop-item" data-val="${String(idx + 1).padStart(2, '0')}" aria-selected="${Number(sm) === idx + 1}">${String(idx + 1).padStart(2, '0')} · ${m}</button>`).join('')}
        </div>
      </div>
      <div class="dob-field-wrap">
        <input class="iso-field text-center num" id="${idPrefix}-year" type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" value="${esc(sy)}" autocomplete="off" aria-label="Year" ${reqAttr}>
        <div class="dob-popover" id="${idPrefix}-pop-y" hidden role="listbox" aria-label="Year list">
          ${years.map((y) => `<button type="button" class="dob-pop-item num" data-val="${y}" aria-selected="${Number(sy) === y}">${y}</button>`).join('')}
        </div>
      </div>
    </div>
    ${help ? `<span class="field-help">${esc(help)}</span>` : ''}
  </div>`;
}

export function getDatePickerValue(idPrefix = 'su-dob') {
  const d = (document.getElementById(`${idPrefix}-day`)?.value || '').trim().padStart(2, '0');
  const m = (document.getElementById(`${idPrefix}-month`)?.value || '').trim().padStart(2, '0');
  const y = (document.getElementById(`${idPrefix}-year`)?.value || '').trim();
  if (!y || !m || !d) return '';
  return `${y}-${m}-${d}`;
}

export function bindDatePicker(idPrefix = 'su-dob') {
  const wrap = document.getElementById(`${idPrefix}-composite`);
  const dayEl = document.getElementById(`${idPrefix}-day`);
  const monEl = document.getElementById(`${idPrefix}-month`);
  const yrEl = document.getElementById(`${idPrefix}-year`);
  const badgeEl = document.getElementById(`${idPrefix}-mbadge`);
  const popD = document.getElementById(`${idPrefix}-pop-d`);
  const popM = document.getElementById(`${idPrefix}-pop-m`);
  const popY = document.getElementById(`${idPrefix}-pop-y`);
  if (!wrap || !dayEl || !monEl || !yrEl) return () => {};
  const allPops = [popD, popM, popY];

  const closeAll = () => allPops.forEach((p) => { p.hidden = true; });
  const showPop = (pop) => { allPops.forEach((p) => { p.hidden = p !== pop; }); };

  const scrollToMatch = (pop, targetVal) => {
    let matched = null;
    pop.querySelectorAll('.dob-pop-item').forEach((btn) => {
      const hit = targetVal !== '' && btn.dataset.val === targetVal;
      btn.setAttribute('aria-selected', String(hit));
      if (hit) matched = btn;
    });
    if (matched) matched.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const updateMonthBadge = () => {
    const n = Number(monEl.value);
    if (n >= 1 && n <= 12 && monEl.value.trim() !== '') {
      badgeEl.textContent = MONTHS_SHORT[n - 1];
      badgeEl.hidden = false;
    } else {
      badgeEl.hidden = true;
    }
  };

  dayEl.onfocus = () => { showPop(popD); if (dayEl.value) scrollToMatch(popD, dayEl.value.padStart(2, '0')); };
  monEl.onfocus = () => { showPop(popM); if (monEl.value) scrollToMatch(popM, monEl.value.padStart(2, '0')); };
  yrEl.onfocus = () => { showPop(popY); if (yrEl.value.length === 4) scrollToMatch(popY, yrEl.value); };

  dayEl.oninput = () => {
    dayEl.value = dayEl.value.replace(/\D/g, '').slice(0, 2);
    showPop(popD);
    const n = Number(dayEl.value);
    if (n >= 1 && n <= 31) scrollToMatch(popD, String(n).padStart(2, '0'));
  };
  monEl.oninput = () => {
    monEl.value = monEl.value.replace(/\D/g, '').slice(0, 2);
    updateMonthBadge();
    showPop(popM);
    const n = Number(monEl.value);
    if (n >= 1 && n <= 12) scrollToMatch(popM, String(n).padStart(2, '0'));
  };
  monEl.onblur = () => {
    const n = Number(monEl.value);
    if (n >= 1 && n <= 12) {
      monEl.value = String(n).padStart(2, '0');
      updateMonthBadge();
    }
  };
  yrEl.oninput = () => {
    yrEl.value = yrEl.value.replace(/\D/g, '').slice(0, 4);
    showPop(popY);
    if (yrEl.value.length === 4) {
      scrollToMatch(popY, yrEl.value);
    } else if (yrEl.value.length >= 2) {
      const approx = [...popY.querySelectorAll('.dob-pop-item')].find((b) => b.dataset.val.startsWith(yrEl.value));
      if (approx) approx.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  popD.onclick = (e) => {
    const btn = e.target.closest('.dob-pop-item');
    if (!btn) return;
    dayEl.value = btn.dataset.val;
    scrollToMatch(popD, btn.dataset.val);
    closeAll();
    monEl.focus();
  };
  popM.onclick = (e) => {
    const btn = e.target.closest('.dob-pop-item');
    if (!btn) return;
    monEl.value = btn.dataset.val;
    updateMonthBadge();
    scrollToMatch(popM, btn.dataset.val);
    closeAll();
    yrEl.focus();
  };
  popY.onclick = (e) => {
    const btn = e.target.closest('.dob-pop-item');
    if (!btn) return;
    yrEl.value = btn.dataset.val;
    scrollToMatch(popY, btn.dataset.val);
    closeAll();
  };

  const onDocClick = (e) => {
    if (!wrap.contains(e.target)) closeAll();
  };
  document.addEventListener('pointerdown', onDocClick);
  return () => document.removeEventListener('pointerdown', onDocClick);
}

/* Reusable floating popover Select Picker (same Isotope UI as Date Picker) */
export function renderSelectPicker({ id, options = [], value = '', placeholder = 'Select' } = {}) {
  const current = options.find((o) => o.value === value);
  const label = current ? current.label : placeholder;
  return `<div class="dob-field-wrap" id="${id}-wrap" style="position:relative;">
    <button type="button" class="iso-field row-between" id="${id}-btn" aria-haspopup="listbox" aria-expanded="false" style="text-align:left;cursor:pointer;">
      <span id="${id}-label">${esc(label)}</span>
      <span class="muted" style="font-size:0.75rem;">▾</span>
    </button>
    <input type="hidden" id="${id}" value="${esc(value)}">
    <div class="dob-popover dob-popover--wide" id="${id}-pop" hidden role="listbox">
      ${options.map((o) => `<button type="button" class="dob-pop-item" data-val="${esc(o.value)}" aria-selected="${o.value === value}">${esc(o.label)}</button>`).join('')}
    </div>
  </div>`;
}

export function bindSelectPicker(id) {
  const wrap = document.getElementById(`${id}-wrap`);
  const btn = document.getElementById(`${id}-btn`);
  const input = document.getElementById(id);
  const label = document.getElementById(`${id}-label`);
  const pop = document.getElementById(`${id}-pop`);
  if (!wrap || !btn || !input || !pop) return () => {};

  const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.onclick = () => {
    const opening = pop.hidden;
    pop.hidden = !opening;
    btn.setAttribute('aria-expanded', String(opening));
    if (opening) {
      const sel = pop.querySelector('[aria-selected="true"]');
      if (sel) sel.scrollIntoView({ block: 'center' });
    }
  };
  pop.onclick = (e) => {
    const item = e.target.closest('.dob-pop-item');
    if (!item) return;
    input.value = item.dataset.val;
    label.textContent = item.textContent;
    pop.querySelectorAll('.dob-pop-item').forEach((b) => b.setAttribute('aria-selected', String(b === item)));
    close();
  };
  const onDoc = (e) => { if (!wrap.contains(e.target)) close(); };
  document.addEventListener('pointerdown', onDoc);
  return () => document.removeEventListener('pointerdown', onDoc);
}
