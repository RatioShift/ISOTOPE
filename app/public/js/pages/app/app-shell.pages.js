/* Main App Shell (Section 6) — faithful to design/isotope-design-tokens.html */
import { api, state, clearLocalAuthState } from '../../core/api.js';
import { navigate } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import {
  esc, formatTaka, formatNumberPlain, formatMeals, formatShortMonth, formatMonthName, formatDateTime,
} from '../../ui/format.js';
import {
  brandLockup, themeToggleBtn, cellGlyph, monthGlyph, noticeBox, openSheet,
  bindGlobalUiHelpers, showToast, devOutboxButton, avatarHtml,
} from '../../ui/components.js';
import { langToggleBtn, t } from '../../ui/i18n.js';
import { hubShell } from '../hub/hub.pages.js';

const root = () => document.getElementById('root');

function appShell({ activeTab, title, unreadNotifs = 0, body, narrow = false }) {
  const navItems = [
    { id: 'home', label: t('nav_home'), ic: 'house', href: '/app/home' },
    { id: 'mess', label: t('nav_mess'), ic: 'users', href: '/app/mess' },
    { id: 'cal', label: t('nav_cal'), ic: 'calendar-days', href: '/app/calendar' },
  ];

  const renderSidebarLinks = () => navItems.map((it) => `
    <a class="nav-item iso-act" href="${it.href}" data-link ${activeTab === it.id ? 'aria-current="page"' : ''}>
      ${icon(it.ic)}<span>${it.label}</span>
    </a>
  `).join('') + `
    <button type="button" class="nav-item iso-act" data-open-more ${activeTab === 'more' ? 'aria-current="page"' : ''}>
      ${icon('ellipsis')}<span>${t('nav_more')}</span>
    </button>
  `;

  return `<div class="app-shell">
    <aside class="app-sidebar" aria-label="Main navigation">
      ${brandLockup({ href: '/app/home' })}
      <div class="stack-sm" style="margin-top:var(--space-2);">
        ${renderSidebarLinks()}
        <button type="button" class="iso-btn iso-btn--primary iso-act" data-open-add style="margin-top:var(--space-3);justify-content:flex-start;">
          ${icon('plus', 'icon-sm')}<span>Add entry</span>
        </button>
      </div>
      <div style="margin-top:auto;">
        <a class="nav-item iso-act" href="/hub" data-link>${icon('arrow-right-left')}<span>Switch / Hub</span></a>
      </div>
    </aside>

    <div style="display:flex;flex-direction:column;min-width:0;">
      <header class="app-header" id="app-hdr">
        <div class="app-header__left">
          <span class="mobile-only-mark">${brandLockup({ href: '/app/home', label: false })}</span>
          <h1 class="app-header__title">${esc(title)}</h1>
        </div>
        <div class="app-header__right">
          <a href="/app/notifications" data-link class="iso-icon-btn iso-act" aria-label="${t('notifications')}">
            ${icon('bell', 'icon-sm')}
            ${unreadNotifs > 0 ? `<span class="notif-dot">${unreadNotifs > 9 ? '9+' : unreadNotifs}</span>` : ''}
          </a>
        </div>
      </header>

      <main class="app-content ${narrow ? 'app-content--narrow' : ''}">${body}</main>
    </div>

    <nav class="bottom-nav" aria-label="Primary navigation">
      <a class="nav-item iso-act" href="/app/home" data-link ${activeTab === 'home' ? 'aria-current="page"' : ''}>${icon('house')}<span>${t('nav_home')}</span></a>
      <a class="nav-item iso-act" href="/app/mess" data-link ${activeTab === 'mess' ? 'aria-current="page"' : ''}>${icon('users')}<span>${t('nav_mess')}</span></a>
      <button type="button" class="iso-fab iso-act" data-open-add aria-label="${t('add_entry')}">${icon('plus')}</button>
      <a class="nav-item iso-act" href="/app/calendar" data-link ${activeTab === 'cal' ? 'aria-current="page"' : ''}>${icon('calendar-days')}<span>${t('nav_cal')}</span></a>
      <button type="button" class="nav-item iso-act" data-open-more ${activeTab === 'more' ? 'aria-current="page"' : ''}>${icon('ellipsis')}<span>${t('nav_more')}</span></button>
    </nav>
    ${devOutboxButton()}
  </div>`;
}

function openMoreDrawer() {
  const drawer = document.getElementById('global-drawer');
  if (!drawer) return;
  const u = state.user || {};
  const m = state.membership || {};
  const initial = (u.fullName || u.email || 'U').trim()[0].toUpperCase();

  drawer.innerHTML = `
    <div class="row-between">
      ${brandLockup({ href: '/app/home' })}
      <button type="button" class="iso-icon-btn iso-act" data-close-drawer aria-label="Close">${icon('x', 'icon-sm')}</button>
    </div>

    <a class="drawer-profile-card iso-act" href="/account/profile" data-link data-drawer-nav>
      ${avatarHtml(u, { className: 'av', style: 'width:2.75rem;height:2.75rem;' })}
      <div style="min-width:0;">
        <strong class="t-amount truncate" style="display:block;">${esc(u.fullName || 'User')}</strong>
        <p class="t-caption muted truncate">${esc(u.email || '')}</p>
      </div>
      ${icon('chevron-right', 'icon-sm')}
    </a>

    <nav class="drawer-nav-group" aria-label="More menu">
      <a class="drawer-item iso-act" href="/app/mess" data-link data-drawer-nav>
        <span class="drawer-item__icon k-rent">${icon('users', 'icon-sm')}</span>
        <div style="min-width:0;">
          <strong class="t-body" style="display:block;">${t('mess_profile')}</strong>
          <p class="t-caption muted truncate">${esc(m.messName || t('view_mess_sub'))}</p>
        </div>
        ${icon('chevron-right', 'icon-sm')}
      </a>

      <a class="drawer-item iso-act" href="/app/meals" data-link data-drawer-nav>
        <span class="drawer-item__icon k-meals">${icon('utensils', 'icon-sm')}</span>
        <div style="min-width:0;">
          <strong class="t-body" style="display:block;">${t('meals_page')}</strong>
          <p class="t-caption muted truncate">${t('meals_sub')}</p>
        </div>
        ${icon('chevron-right', 'icon-sm')}
      </a>

      <a class="drawer-item iso-act" href="/app/bazar" data-link data-drawer-nav>
        <span class="drawer-item__icon k-bazar">${icon('shopping-basket', 'icon-sm')}</span>
        <div style="min-width:0;">
          <strong class="t-body" style="display:block;">${t('bazar_page')}</strong>
          <p class="t-caption muted truncate">${t('bazar_sub')}</p>
        </div>
        ${icon('chevron-right', 'icon-sm')}
      </a>

      <a class="drawer-item iso-act" href="/account/settings" data-link data-drawer-nav>
        <span class="drawer-item__icon k-utility">${icon('settings', 'icon-sm')}</span>
        <div style="min-width:0;">
          <strong class="t-body" style="display:block;">${t('settings_short')}</strong>
          <p class="t-caption muted truncate">${t('settings_sub')}</p>
        </div>
        ${icon('chevron-right', 'icon-sm')}
      </a>
    </nav>
  `;

  drawer.showModal();
  drawer.querySelectorAll('[data-close-drawer], [data-drawer-nav]').forEach((el) => {
    el.addEventListener('click', () => drawer.close());
  });
  drawer.onclick = (e) => { if (e.target === drawer) drawer.close(); };
}

function bindShellCommon(onAfterEntry) {
  bindGlobalUiHelpers();
  const hdr = document.getElementById('app-hdr');
  if (hdr) {
    const onScroll = () => hdr.classList.toggle('scrolled', window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  document.querySelectorAll('[data-open-add]').forEach((b) => {
    b.onclick = () => openAddEntrySheet(onAfterEntry);
  });
  document.querySelectorAll('[data-open-more]').forEach((b) => {
    b.onclick = () => openMoreDrawer();
  });
}

/* === (+) Add Entry Bottom Sheet === */
function openAddEntrySheet(onSaved) {
  openSheet(`<div class="stack">
    <div class="row-between">
      <h2 class="t-title-lg">Add entry</h2>
      <button type="button" class="iso-icon-btn iso-act" data-close-sheet aria-label="Close">${icon('x')}</button>
    </div>
    <div class="quad-wrap" id="add-picker">
      <div class="quad">
        <button type="button" class="iso-card iso-charge iso-act k-meals is-due" data-pick="bazar" style="min-height:5.5rem;">
          <strong class="t-amount">Food bazar</strong>
          <span class="t-caption secondary">Items and cost</span>
        </button>
        <button type="button" class="iso-card iso-charge iso-act k-utility is-due" data-pick="water" style="min-height:5.5rem;">
          <strong class="t-amount">Water</strong>
          <span class="t-caption secondary">Jars & utility</span>
        </button>
        <button type="button" class="iso-card iso-charge iso-act k-rent is-settled" data-pick="meal" style="min-height:7rem;">
          <strong class="t-amount">Today’s meal</strong>
          <span class="t-kpi">2</span>
          <span class="t-caption" style="opacity:.9;">Lunch and dinner</span>
        </button>
        <button type="button" class="iso-card iso-charge iso-act k-bazar is-due" data-pick="nonfood" style="min-height:7rem;">
          <strong class="t-amount">Non-food</strong>
          <span class="t-caption secondary">Repairs & items</span>
        </button>
      </div>
    </div>
    <form id="add-form" class="stack" hidden>
      <div id="add-err"></div>
      <div class="row-between">
        <strong class="t-title-md" id="add-kind-title">Add entry</strong>
        <button type="button" class="iso-btn iso-btn--quiet iso-act" id="add-back">Back</button>
      </div>
      <div id="add-meal-fields" class="stack-sm" hidden>
        <div class="row-between">
          <span class="t-body">Today’s meals</span>
          <span class="row-wrap">
            <button type="button" class="iso-btn iso-btn--secondary iso-act" id="meal-dec" aria-label="Fewer meals">−</button>
            <strong id="meal-val" class="t-kpi num" style="min-width:2.5rem;text-align:center;">2</strong>
            <button type="button" class="iso-btn iso-btn--secondary iso-act" id="meal-inc" aria-label="More meals">+</button>
          </span>
        </div>
      </div>
      <div id="add-money-fields" class="stack-sm" hidden>
        <div class="field-group">
          <label class="field-label" for="add-title">Items / description</label>
          <input class="iso-field" id="add-title" placeholder="e.g. Rice, eggs, vegetables">
        </div>
        <div class="field-group">
          <label class="field-label" for="add-amt">Amount (৳)</label>
          <input class="iso-field t-kpi text-right num" id="add-amt" inputmode="decimal" placeholder="0">
        </div>
      </div>
      <button type="submit" class="iso-btn iso-btn--primary iso-btn--block iso-act">Save entry</button>
    </form>
  </div>`, (sheet) => {
    const picker = sheet.querySelector('#add-picker');
    const form = sheet.querySelector('#add-form');
    const mealFields = sheet.querySelector('#add-meal-fields');
    const moneyFields = sheet.querySelector('#add-money-fields');
    const mealVal = sheet.querySelector('#meal-val');
    let picked = 'bazar';

    sheet.querySelector('#meal-dec').onclick = () => {
      mealVal.textContent = formatMeals(Math.max(0, Number(mealVal.textContent) - 0.5));
    };
    sheet.querySelector('#meal-inc').onclick = () => {
      mealVal.textContent = formatMeals(Math.min(10, Number(mealVal.textContent) + 0.5));
    };

    sheet.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.onclick = () => {
        picked = btn.dataset.pick;
        picker.hidden = true;
        form.hidden = false;
        const isMeal = picked === 'meal';
        mealFields.hidden = !isMeal;
        moneyFields.hidden = isMeal;
        sheet.querySelector('#add-kind-title').textContent = btn.querySelector('strong').textContent;
      };
    });

    sheet.querySelector('#add-back').onclick = () => {
      form.hidden = true;
      picker.hidden = false;
    };

    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const body = picked === 'meal'
          ? { type: 'meal', count: Number(mealVal.textContent) }
          : { type: picked, title: sheet.querySelector('#add-title').value.trim(), amount: Number(sheet.querySelector('#add-amt').value) };
        const res = await api('/api/app/entries', { method: 'POST', body });
        sheet.close();
        showToast(res.message);
        if (onSaved) onSaved();
      } catch (err) {
        sheet.querySelector('#add-err').innerHTML = noticeBox('danger', err.message);
      }
    };
  });
}

/* === /app/home === */
export async function renderAppHome() {
  state.uiScope = 'mess';
  let data;
  try { data = await api('/api/app/home'); }
  catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/login', { replace: true });
  }

  const map = Object.fromEntries(data.cells.map((c) => [c.key, c]));
  const wordFor = (key, st) => {
    if (key === 'bazar') return st === 'settled' ? 'Credited ✓' : st === 'verifying' ? 'Verifying' : 'Credit';
    return st === 'settled' ? 'Paid ✓' : st === 'verifying' ? 'Verifying' : 'Due';
  };
  const clsFor = (st) => st === 'settled' ? 'is-settled' : st === 'verifying' ? 'is-live' : st === 'due' ? 'is-due' : '';

  const mealAmt = map.meals.amountPaisa;
  const utilAmt = map.utility.amountPaisa;
  const bazarAmt = Math.abs(map.bazar.amountPaisa);
  const eqText = data.overallPhase === 'is-settled'
    ? 'All four cells are filled.'
    : `${formatNumberPlain(mealAmt)} + ${formatNumberPlain(utilAmt)} − ${formatNumberPlain(bazarAmt)} = ${formatNumberPlain(data.netDuePaisa)}`;

  const payBtnClass = data.overallPhase === 'is-due'
    ? 'iso-btn iso-btn--primary iso-btn--block iso-act'
    : `iso-btn iso-btn--block iso-charge k-all ${data.overallPhase}`;
  const payBtnLabel = data.overallPhase === 'is-due'
    ? `I have paid by ${esc(data.mess.paymentMethod || 'bKash')}`
    : data.overallPhase === 'is-live'
      ? '<span class="iso-plate">Verifying</span>'
      : 'Verified ✓';

  const body = `
    <div class="due-hero">
      <p class="t-caption muted">Your due · 31 Dec</p>
      <strong class="t-display num ${data.overallPhase}" id="home-due">${formatTaka(data.netDuePaisa)}</strong>
      <span class="badge ${data.overallPhase === 'is-settled' ? 'badge--success' : data.overallPhase === 'is-live' ? 'badge--info' : 'badge--warning'}">
        ${data.overallPhase === 'is-settled' ? 'Complete' : data.overallPhase === 'is-live' ? 'Waiting for manager' : '5 days left'}
      </span>
    </div>

    ${data.rejectionReason ? noticeBox('danger', `Rejected: ${data.rejectionReason}`) : ''}

    <div class="quad-wrap">
      <div class="quad">
        <div class="iso-card iso-charge k-meals ${clsFor(map.meals.state)}">
          <span class="iso-plate t-label">Meals</span>
          <div class="iso-plate">
            <span class="iso-figure num">${formatTaka(map.meals.amountPaisa)}</span>
            <span class="t-caption">${wordFor('meals', map.meals.state)} · ${formatMeals(data.myMeals)} meals</span>
          </div>
        </div>
        <div class="iso-card iso-charge k-utility ${clsFor(map.utility.state)}">
          <span class="iso-plate t-label">Utility</span>
          <div class="iso-plate">
            <span class="iso-figure num">${formatTaka(map.utility.amountPaisa)}</span>
            <span class="t-caption">${wordFor('utility', map.utility.state)}</span>
          </div>
        </div>
        <div class="iso-card iso-charge k-rent ${clsFor(map.rent.state)}">
          <span class="iso-plate t-label">Seat rent</span>
          <div class="iso-plate">
            <span class="iso-figure num">${formatTaka(map.rent.amountPaisa)}</span>
            <span class="t-caption">${wordFor('rent', map.rent.state)}</span>
          </div>
        </div>
        <div class="iso-card iso-charge k-bazar ${clsFor(map.bazar.state)}">
          <span class="iso-plate t-label">Your bazar</span>
          <div class="iso-plate">
            <span class="iso-figure num">${formatTaka(map.bazar.amountPaisa, { showMinusSpace: true })}</span>
            <span class="t-caption">${wordFor('bazar', map.bazar.state)}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="stack-sm">
      <p class="due-hero__eq text-center">${esc(eqText)}</p>
      <button type="button" id="pay-btn" class="${payBtnClass}" ${data.overallPhase !== 'is-due' ? 'aria-disabled="true"' : ''}>${payBtnLabel}</button>
      <p class="t-caption muted text-center" id="pay-status" role="status"></p>
    </div>

    <div class="list-group">
      <div class="iso-row iso-row--no-icon">
        <div>
          <strong class="t-body">Meal rate</strong>
          <p class="t-caption muted"><span class="num">${formatTaka(data.totalMealCostPaisa)}</span> ÷ ${formatMeals(data.totalMeals)} meals</p>
        </div>
        <strong class="t-amount num">${formatTaka(data.mealRatePaisa, { forceDecimals: true })}</strong>
      </div>
      <div class="iso-row iso-row--no-icon">
        <div>
          <strong class="t-body">Today’s bazar</strong>
          <p class="t-caption muted">${data.tomorrowBazar ? `Tomorrow: ${esc(data.tomorrowBazar.name)}` : 'Check calendar'}</p>
        </div>
        <strong class="t-amount">${esc(data.todayBazar?.name || '—')}</strong>
      </div>
    </div>

    ${data.mess.role === 'manager' && data.pendingPayments.length > 0 ? `
      <section class="stack-sm">
        <h2 class="t-title-md">Manager queue · Verify payments</h2>
        ${data.pendingPayments.map((p) => `
          <div class="iso-card stack-sm">
            <div class="row-between">
              <div>
                <p class="t-caption muted">${esc(p.payment_method || 'bKash')} · ${p.entry_count} item(s)</p>
                <p class="t-body"><strong>${esc(p.full_name)}</strong> sent <strong class="num is-live">${formatTaka(p.total_paisa)}</strong></p>
              </div>
              <span class="badge badge--info">Verifying</span>
            </div>
            <div class="grid-two">
              <button type="button" class="iso-btn iso-btn--primary iso-act" data-pay-decide="verify" data-uid="${esc(p.user_id)}">Verify</button>
              <button type="button" class="iso-btn iso-btn--danger iso-act" data-pay-decide="reject" data-uid="${esc(p.user_id)}">Reject</button>
            </div>
          </div>
        `).join('')}
      </section>
    ` : ''}

    ${data.mess.role === 'manager' && (data.pendingRequestsCount > 0 || data.pendingLeaveCount > 0) ? `
      <div class="list-group">
        ${data.pendingRequestsCount > 0 ? `<a class="iso-row iso-act" href="/app/mess/requests" data-link>${icon('user-plus', 'icon-sm')}<span><strong>${data.pendingRequestsCount}</strong> pending join request(s)</span>${icon('chevron-right', 'icon-sm')}</a>` : ''}
        ${data.pendingLeaveCount > 0 ? `<a class="iso-row iso-act" href="/app/mess/leave-requests" data-link>${icon('arrow-right-left', 'icon-sm')}<span><strong>${data.pendingLeaveCount}</strong> pending leave request(s)</span>${icon('chevron-right', 'icon-sm')}</a>` : ''}
      </div>
    ` : ''}
  `;

  root().innerHTML = appShell({
    activeTab: 'home',
    title: formatShortMonth(data.month),
    unreadNotifs: data.unreadNotifs,
    narrow: true,
    body,
  });
  bindShellCommon(renderAppHome);

  const payBtn = document.getElementById('pay-btn');
  if (payBtn && data.overallPhase === 'is-due') {
    payBtn.onclick = async () => {
      if (!navigator.onLine) {
        document.getElementById('pay-status').textContent = 'Not sent yet. You are offline, so this stays Due.';
        return;
      }
      try {
        const res = await api('/api/app/payments/mark-sent', { method: 'POST', body: { method: data.mess.paymentMethod || 'bKash' } });
        showToast(res.message);
        renderAppHome();
      } catch (err) {
        document.getElementById('pay-status').textContent = err.message;
      }
    };
  }

  document.querySelectorAll('[data-pay-decide]').forEach((btn) => {
    btn.onclick = async () => {
      const decision = btn.dataset.payDecide;
      const reason = decision === 'reject' ? prompt('Reason for rejection:', 'Transaction ID did not match.') : undefined;
      if (decision === 'reject' && reason === null) return;
      await api('/api/app/payments/decide', { method: 'POST', body: { userId: btn.dataset.uid, decision, reason } });
      showToast(decision === 'verify' ? 'Payment verified (solid Paid ✓).' : 'Payment rejected (back to Due).');
      renderAppHome();
    };
  });
}

/* === /app/mess === */
export async function renderAppMess() {
  let data;
  try { data = await api('/api/app/mess'); }
  catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/hub', { replace: true });
  }

  const isMgr = data.mess.role === 'manager';
  const totalMessMeals = data.members.reduce((s, m) => s + Number(m.meals || 0), 0);
  const body = `
    <div class="iso-card stack-sm">
      <div class="grid-two">
        <div>
          <span class="t-caption muted">Mess</span>
          <p class="t-title-md"><sup class="t-micro muted">${formatMeals(totalMessMeals)}</sup>${esc(data.mess.name)}</p>
          <p class="t-caption muted">${esc(data.mess.uniqueCode)} · ${esc(data.mess.paymentMethod)} ${esc(data.mess.paymentNumber)}</p>
        </div>
        <div class="text-right">
          <span class="t-caption muted">Manager</span>
          <p class="t-title-md">${esc(data.mess.managerName)}</p>
          <p class="t-caption muted">Cut-off: ${esc(data.mess.mealCutoffTime || '10:00')}</p>
        </div>
      </div>
      ${isMgr ? `<button type="button" id="edit-mess-btn" class="iso-btn iso-btn--secondary iso-btn--pill iso-act" style="min-height:2.625rem;">${t('edit_mess_profile')}</button>` : ''}
    </div>

    <div class="iso-card grid-two">
      <div>
        <span class="t-caption muted">Today’s bazar</span>
        <p class="t-amount">${esc(data.todayBazar)}</p>
      </div>
      <div class="text-right">
        <span class="t-caption muted">Tomorrow</span>
        <p class="t-amount">${esc(data.tomorrowBazar)}</p>
      </div>
    </div>

    <section class="stack-sm">
      <h2 class="t-title-md">Members</h2>
      <div class="list-group">
        ${data.members.map((m) => `<div class="iso-row">
          ${monthGlyph(m.cells)}
          <div style="min-width:0;">
            <strong class="t-body">${m.meals > 0 ? `<sup class="t-micro muted" aria-label="${formatMeals(m.meals)} meals">${formatMeals(m.meals)}</sup>` : ''}${esc(m.name)}</strong>
            <p class="t-caption muted">${esc(m.roomLabel)}${m.role === 'manager' ? ' · Manager' : ''}</p>
          </div>
          <span class="badge ${m.badge === 'Complete' ? 'badge--success' : m.badge === 'Verifying' ? 'badge--info' : 'badge--warning'}">${esc(m.badge)}</span>
        </div>`).join('')}
      </div>
    </section>

    <section class="stack-sm">
      <h2 class="t-title-md">Utility bills · ${esc(formatShortMonth(data.month))}</h2>
      <div class="list-group">
        ${data.bills.map((b) => `<div class="iso-row iso-row--no-icon">
          <div>
            <strong class="t-body">${esc(b.title)}</strong>
            <p class="t-caption muted">${esc(formatShortMonth(data.month))}</p>
          </div>
          <strong class="t-amount num">${formatTaka(b.amount_paisa)}</strong>
        </div>`).join('')}
      </div>
    </section>
  `;

  root().innerHTML = appShell({ activeTab: 'mess', title: t('mess_profile'), narrow: true, body });
  bindShellCommon(renderAppMess);

  const editMessBtn = document.getElementById('edit-mess-btn');
  if (editMessBtn) {
    editMessBtn.onclick = () => {
      openSheet(`<div class="stack">
        <div class="row-between">
          <h2 class="t-title-lg">${t('edit_mess_profile')}</h2>
          <button type="button" class="iso-icon-btn iso-act" data-close-sheet aria-label="Close">${icon('x')}</button>
        </div>
        <div id="em-mess-err"></div>
        <form id="em-mess-form" class="stack-sm">
          <div class="field-group">
            <label class="field-label" for="mm-name">Mess name</label>
            <input class="iso-field" id="mm-name" value="${esc(data.mess.name)}" required>
          </div>
          <div class="grid-two" style="gap:var(--space-2);">
            <div class="field-group">
              <label class="field-label" for="mm-method">Payment method</label>
              <input class="iso-field" id="mm-method" value="${esc(data.mess.paymentMethod || 'bKash')}">
            </div>
            <div class="field-group">
              <label class="field-label" for="mm-num">Payment number</label>
              <input class="iso-field" id="mm-num" value="${esc(data.mess.paymentNumber || '')}">
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="mm-cut">Daily meal cut-off (HH:MM)</label>
            <input class="iso-field" id="mm-cut" value="${esc(data.mess.mealCutoffTime || '10:00')}" placeholder="10:00">
          </div>
          <button type="submit" class="iso-btn iso-btn--primary iso-btn--pill iso-btn--block iso-act">Save mess profile</button>
        </form>
      </div>`, (sheet) => {
        sheet.querySelector('#em-mess-form').onsubmit = async (e) => {
          e.preventDefault();
          try {
            await api('/api/app/mess/profile', {
              method: 'POST',
              body: {
                name: sheet.querySelector('#mm-name').value.trim(),
                paymentMethod: sheet.querySelector('#mm-method').value.trim(),
                paymentNumber: sheet.querySelector('#mm-num').value.trim(),
                mealCutoffTime: sheet.querySelector('#mm-cut').value.trim(),
              },
            });
            sheet.close();
            showToast('Mess profile updated.');
            renderAppMess();
          } catch (err) {
            sheet.querySelector('#em-mess-err').innerHTML = noticeBox('danger', err.message);
          }
        };
      });
    };
  }
}

/* === /app/calendar === */
export async function renderAppCalendar() {
  let data;
  try { data = await api('/api/app/calendar'); }
  catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/hub', { replace: true });
  }

  const [y, m] = data.month.split('-').map(Number);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mealMap = Object.fromEntries(data.meals.map((r) => [r.meal_date, r.count]));
  const dutySet = new Set(data.myDutyDates);
  const dows = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  let cellsHtml = dows.map((d) => `<span class="cal-dow">${d}</span>`).join('');
  for (let i = 0; i < firstDow; i++) cellsHtml += `<span></span>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${data.month}-${String(d).padStart(2, '0')}`;
    const count = Math.round(mealMap[ds] || 0);
    const isDuty = dutySet.has(ds);
    const isToday = ds === data.today;
    cellsHtml += `<button type="button" class="cal-day iso-act ${isDuty ? 'duty' : ''}" data-day="${ds}" aria-pressed="${isToday}">
      <span>${d}</span>
      <u>${'<i></i>'.repeat(Math.min(4, count))}</u>
    </button>`;
  }

  const body = `
    <div class="stack-sm">
      <div class="iso-card" style="padding:var(--space-3);">
        <div class="cal-grid" id="cal-grid">${cellsHtml}</div>
      </div>
      <p class="t-caption muted">One mark per meal. Outlined day is your bazar turn. Daily cut-off: ${esc(data.cutoffTime)}.</p>
    </div>

    <section class="stack-sm">
      <h2 class="t-title-md">Entries · ${esc(formatMonthName(data.month))}</h2>
      <div class="list-group">
        ${data.entries.map((e) => `<div class="iso-row">
          ${cellGlyph(e.category === 'deposit' || e.category === 'adjustment' ? 'all' : e.category)}
          <div style="min-width:0;">
            <strong class="t-body truncate" style="display:block;">${esc(e.title)}</strong>
            <p class="t-caption muted">${esc(e.payment_state)}</p>
          </div>
          <strong class="t-amount num">${formatTaka(e.amount_paisa)}</strong>
        </div>`).join('')}
      </div>
    </section>
  `;

  root().innerHTML = appShell({ activeTab: 'cal', title: formatMonthName(data.month), narrow: true, body });
  bindShellCommon(renderAppCalendar);

  const grid = document.getElementById('cal-grid');
  grid.onclick = (e) => {
    const btn = e.target.closest('.cal-day');
    if (!btn) return;
    grid.querySelectorAll('.cal-day').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  };
}

/* === /app/meals (Dedicated Meals page from More drawer) === */
export async function renderAppMeals() {
  let home, cal;
  try {
    [home, cal] = await Promise.all([api('/api/app/home'), api('/api/app/calendar')]);
  } catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/hub', { replace: true });
  }

  const todayMeal = cal.meals.find((m) => m.meal_date === cal.today)?.count ?? 2;
  const body = `
    <div class="iso-card iso-charge k-meals is-due stack-sm">
      <div class="row-between">
        <div>
          <span class="t-caption secondary">${esc(formatMonthName(cal.month))}</span>
          <h2 class="t-kpi num">${formatMeals(home.myMeals)} meals</h2>
        </div>
        <div class="text-right">
          <span class="t-caption secondary">${t('meal_rate')}</span>
          <p class="t-title-md num">${formatTaka(home.mealRatePaisa, { forceDecimals: true })}</p>
        </div>
      </div>
      <p class="t-caption secondary">Mess total: ${formatMeals(home.totalMeals)} meals · Daily cut-off: ${esc(cal.cutoffTime)}</p>
    </div>

    <div class="iso-card stack-sm">
      <div class="row-between">
        <div>
          <strong class="t-title-md">Today’s meals</strong>
          <p class="t-caption muted">${esc(cal.today)}</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="iso-btn iso-btn--secondary iso-act" id="ml-dec" aria-label="Fewer meals">−</button>
          <strong class="t-kpi num" id="ml-val" style="min-width:2.5rem;text-align:center;">${formatMeals(todayMeal)}</strong>
          <button type="button" class="iso-btn iso-btn--secondary iso-act" id="ml-inc" aria-label="More meals">+</button>
        </div>
      </div>
      <button type="button" class="iso-btn iso-btn--primary iso-btn--pill iso-act" id="ml-save">Save today’s meals</button>
    </div>

    <section class="stack-sm">
      <h2 class="t-title-md">Daily meal log</h2>
      <div class="list-group">
        ${cal.meals.slice().reverse().map((m) => `<div class="iso-row">
          ${cellGlyph('meals')}
          <div><strong class="t-body">${esc(m.meal_date)}</strong></div>
          <strong class="t-amount num">${formatMeals(m.count)} meals</strong>
        </div>`).join('') || `<div class="iso-row iso-row--no-icon"><span class="muted">No meals logged yet.</span></div>`}
      </div>
    </section>
  `;

  root().innerHTML = appShell({ activeTab: 'more', title: t('meals_page'), narrow: true, body });
  bindShellCommon(renderAppMeals);

  const valEl = document.getElementById('ml-val');
  document.getElementById('ml-dec').onclick = () => { valEl.textContent = formatMeals(Math.max(0, Number(valEl.textContent) - 0.5)); };
  document.getElementById('ml-inc').onclick = () => { valEl.textContent = formatMeals(Math.min(10, Number(valEl.textContent) + 0.5)); };
  document.getElementById('ml-save').onclick = async () => {
    const res = await api('/api/app/entries', { method: 'POST', body: { type: 'meal', count: Number(valEl.textContent), date: cal.today } });
    showToast(res.message);
    renderAppMeals();
  };
}

/* === /app/bazar (Dedicated Bazar page from More drawer) === */
export async function renderAppBazar() {
  let home, cal;
  try {
    [home, cal] = await Promise.all([api('/api/app/home'), api('/api/app/calendar')]);
  } catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/hub', { replace: true });
  }

  const bazarCell = home.cells.find((c) => c.key === 'bazar') || { amountPaisa: 0, state: 'settled' };
  const bazarEntries = cal.entries.filter((e) => e.category === 'bazar');

  const body = `
    <div class="iso-card iso-charge k-bazar is-settled stack-sm">
      <div class="row-between">
        <div>
          <span class="t-caption" style="opacity:.86;">${t('cell_bazar')}</span>
          <h2 class="t-kpi num">${formatTaka(bazarCell.amountPaisa, { showMinusSpace: true })}</h2>
        </div>
        <span class="badge badge--success">${t('state_credited')}</span>
      </div>
      <p class="t-caption" style="opacity:.9;">${t('todays_bazar')}: <strong>${esc(home.todayBazar?.name || '—')}</strong>${home.tomorrowBazar ? ` · Tomorrow: ${esc(home.tomorrowBazar.name)}` : ''}</p>
    </div>

    <div class="iso-card stack-sm">
      <strong class="t-title-md">Your upcoming bazar turn(s)</strong>
      <p class="t-caption secondary">${cal.myDutyDates.length ? cal.myDutyDates.join(', ') : 'No upcoming duty assigned this month.'}</p>
      <button type="button" class="iso-btn iso-btn--primary iso-btn--pill iso-act" data-open-add>${t('add_entry')}</button>
    </div>

    <section class="stack-sm">
      <h2 class="t-title-md">Bazar entries</h2>
      <div class="list-group">
        ${bazarEntries.map((e) => `<div class="iso-row">
          ${cellGlyph('bazar')}
          <div style="min-width:0;">
            <strong class="t-body truncate" style="display:block;">${esc(e.title)}</strong>
            <p class="t-caption muted">${esc(e.payment_state)}</p>
          </div>
          <strong class="t-amount num">${formatTaka(e.amount_paisa)}</strong>
        </div>`).join('') || `<div class="iso-row iso-row--no-icon"><span class="muted">No bazar entries yet.</span></div>`}
      </div>
    </section>
  `;

  root().innerHTML = appShell({ activeTab: 'more', title: t('bazar_page'), narrow: true, body });
  bindShellCommon(renderAppBazar);
}

/* === /app/more (redirects/opens settings cleanly if visited directly) === */
export async function renderAppMore() {
  navigate('/account/settings', { replace: true });
}

/* === /app/notifications (Scoped: Hub = Global/Company only; Mess = Mess + Global) === */
export async function renderNotifications({ query = {} } = {}) {
  const isGlobal = query.scope === 'global' || state.uiScope === 'hub' || !state.membership;
  const qs = isGlobal ? '?scope=global' : '?scope=mess';
  const data = await api(`/api/notifications${qs}`);
  await api(`/api/notifications/read-all${qs}`, { method: 'POST' }).catch(() => {});
  const body = `
    <p class="settings-group-label">${isGlobal ? 'Isotope announcements (Global)' : 'Mess &amp; global notifications'}</p>
    <div class="list-group">
      ${data.notifications.map((n) => `<a class="iso-row iso-row--no-icon iso-act" href="${esc(n.link_path || (isGlobal ? '/hub' : '/app/home'))}" data-link>
        <div>
          <strong class="t-body">${esc(n.title)}</strong>
          <p class="t-caption secondary">${esc(n.body)}</p>
          <p class="t-caption muted">${esc(formatDateTime(n.created_at))}</p>
        </div>
        ${n.read_at ? '' : `<span class="badge badge--info">New</span>`}
      </a>`).join('') || `<div class="iso-row iso-row--no-icon"><span class="muted">${isGlobal ? 'No global announcements right now.' : 'No notifications yet.'}</span></div>`}
    </div>
  `;

  if (isGlobal) {
    root().innerHTML = hubShell(body, { showBack: true, backHref: '/hub', title: t('notifications') });
    bindGlobalUiHelpers();
    return;
  }

  root().innerHTML = appShell({ activeTab: 'home', title: t('notifications'), narrow: true, body });
  bindShellCommon(() => renderNotifications({ query }));
}
