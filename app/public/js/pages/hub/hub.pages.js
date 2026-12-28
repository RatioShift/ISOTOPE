/* Hub & Mess Setup pages (Page tree sections 2 & 3 setup) */
import { api, state, refreshSession, clearLocalAuthState } from '../../core/api.js';
import { syncMessToFirestore } from '../../core/firebase.js';
import { navigate } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { esc, formatTaka, formatDateTime, formatCountdown } from '../../ui/format.js';
import {
  authLayout, brandLockup, themeToggleBtn, getTheme, setTheme, devOutboxButton,
  passwordField, noticeBox, bindGlobalUiHelpers, showToast, avatarHtml,
} from '../../ui/components.js';
import { getLang, setLang, langToggleBtn, t } from '../../ui/i18n.js';

const root = () => document.getElementById('root');

export function hubShell(content, { showBack = false, backHref = '/hub', title = '', unreadNotifs = 0 } = {}) {
  return `<div class="hub-shell">
    <header class="hub-nav">
      <div class="hub-nav__inner">
        ${showBack
          ? `<a class="iso-icon-btn iso-act" href="${esc(backHref)}" data-back aria-label="Back">${icon('arrow-left', 'icon-sm')}</a>`
          : brandLockup({ href: '/hub' })}
        ${title ? `<strong class="t-title-md">${esc(title)}</strong>` : ''}
        <div class="hub-nav__actions">
          ${!showBack
            ? `<a href="/app/notifications?scope=global" data-link class="iso-icon-btn iso-act" aria-label="${t('notifications')}" title="${t('notifications')}">
                 ${icon('bell', 'icon-sm')}
                 ${unreadNotifs > 0 ? `<span class="notif-dot">${unreadNotifs > 9 ? '9+' : unreadNotifs}</span>` : ''}
               </a>
               <a href="/account/settings" data-link class="iso-icon-btn iso-act" aria-label="${t('settings_title')}" title="${t('settings_title')}">${icon('settings', 'icon-sm')}</a>`
            : `<span style="width:2.5rem;" aria-hidden="true"></span>`}
        </div>
      </div>
    </header>
    <main class="hub-main">${content}</main>
    ${devOutboxButton()}
  </div>`;
}

function hubHeaderRow(u, subtitle) {
  const firstName = (u.fullName || 'there').split(/\s+/)[0];
  return `
    <section class="hub-top-row">
      <div class="hub-welcome">
        <h1 class="hub-welcome__title">${t('welcome')}, ${esc(firstName)}</h1>
        <p class="hub-welcome__sub truncate">${esc(subtitle)}</p>
      </div>
      ${avatarHtml(u, { className: 'hub-avatar-lg' })}
    </section>
    <a href="/account/profile?from=hub" data-link class="iso-btn iso-btn--secondary iso-btn--pill iso-btn--block iso-act" style="min-height:2.75rem;">
      ${icon('user', 'icon-xs')}<span>${t('my_profile')}</span>
    </a>
  `;
}

/* === /account/settings (Unified Settings for both Hub & Main App Shell) === */
export async function renderAccountSettings() {
  if (!state.user) {
    const me = await refreshSession();
    if (!me.authenticated) return navigate('/login', { replace: true });
  }
  const u = state.user;
  const isDark = getTheme() === 'dark';
  const hasMess = Boolean(state.membership);
  const isMgr = state.membership?.role === 'manager';
  const inHubScope = state.uiScope === 'hub' || !hasMess;
  const backHref = inHubScope ? '/hub' : '/app/home';

  const messMgmtHtml = !inHubScope ? `
    <p class="settings-group-label">${t('mess_management')}</p>
    <div class="list-group">
      <a class="iso-row iso-act" href="/hub" data-link>${icon('arrow-right-left', 'icon-sm')}<span>Hub / Leave mess</span>${icon('chevron-right', 'icon-sm')}</a>
      <a class="iso-row iso-act" href="/app/mess/rules" data-link>${icon('file-text', 'icon-sm')}<span>Mess rules &amp; consents</span>${icon('chevron-right', 'icon-sm')}</a>
      <a class="iso-row iso-act" href="/app/mess/transfer" data-link>${icon('users', 'icon-sm')}<span>Manager transfer</span>${icon('chevron-right', 'icon-sm')}</a>
      ${isMgr ? `
        <a class="iso-row iso-act" href="/app/mess/requests" data-link>${icon('user-plus', 'icon-sm')}<span>Join requests</span>${icon('chevron-right', 'icon-sm')}</a>
        <a class="iso-row iso-act" href="/app/mess/leave-requests" data-link>${icon('clock', 'icon-sm')}<span>Leave requests</span>${icon('chevron-right', 'icon-sm')}</a>
        <a class="iso-row iso-act" href="/app/mess/security" data-link>${icon('shield', 'icon-sm')}<span>Mess security &amp; audit log</span>${icon('chevron-right', 'icon-sm')}</a>
        <a class="iso-row iso-act" href="/app/mess/close" data-link>${icon('trash-2', 'icon-sm')}<span>Close mess</span>${icon('chevron-right', 'icon-sm')}</a>
      ` : ''}
    </div>
  ` : '';

  root().innerHTML = hubShell(`
    <section class="settings-profile-head">
      <div class="settings-avatar-wrap">
        ${avatarHtml(u, { className: 'hub-avatar-lg', style: 'width:5rem;height:5rem;font-size:1.9rem;' })}
        <a href="/account/profile?from=settings" data-link class="settings-avatar-edit" aria-label="${t('my_profile')}" title="${t('my_profile')}">${icon('user', 'icon-xs')}</a>
      </div>
      <div style="min-width:0;max-width:100%;">
        <strong class="t-title-lg" style="display:block;">${esc(u.fullName)}</strong>
        <p class="t-caption muted truncate">${esc(u.email)}</p>
      </div>
    </section>

    <p class="settings-group-label">${t('account')}</p>
    <div class="list-group">
      <a class="iso-row iso-act" href="/onboarding/profile" data-link>
        ${icon('user', 'icon-sm')}<span>${t('edit_profile')}</span>${icon('chevron-right', 'icon-sm')}
      </a>
      <a class="iso-row iso-act" href="/account/mess-history" data-link>
        ${icon('history', 'icon-sm')}<span>${t('mess_history_title')}</span>${icon('chevron-right', 'icon-sm')}
      </a>
      <a class="iso-row iso-act" href="/account/security" data-link>
        ${icon('shield', 'icon-sm')}<span>${t('account_security_title')}</span>${icon('chevron-right', 'icon-sm')}
      </a>
    </div>

    ${messMgmtHtml}

    <p class="settings-group-label">${t('preferences')}</p>
    <div class="list-group">
      <button type="button" class="iso-row iso-act" id="st-theme-row">
        ${icon(isDark ? 'moon' : 'sun', 'icon-sm')}
        <span>${t('theme')}</span>
        <span class="row-wrap" style="gap:6px;"><span class="t-caption muted" id="st-theme-val">${isDark ? t('dark') : t('light')}</span>${icon('chevron-right', 'icon-sm')}</span>
      </button>
      <button type="button" class="iso-row iso-act" id="st-lang-row">
        ${icon('file-text', 'icon-sm')}
        <span>${t('language')}</span>
        <span class="row-wrap" style="gap:6px;"><span class="t-caption muted">${getLang() === 'bn' ? 'বাংলা' : 'English'}</span>${icon('chevron-right', 'icon-sm')}</span>
      </button>
      <a class="iso-row iso-act" href="${inHubScope ? '/app/notifications?scope=global' : '/app/notifications'}" data-link>
        ${icon('bell', 'icon-sm')}<span>${t('notifications')}</span>${icon('chevron-right', 'icon-sm')}
      </a>
    </div>

    <p class="settings-group-label">${t('support_legal')}</p>
    <div class="list-group">
      <a class="iso-row iso-act" href="/privacy" data-link>
        ${icon('file-text', 'icon-sm')}<span>${t('privacy')}</span>${icon('chevron-right', 'icon-sm')}
      </a>
      <a class="iso-row iso-act" href="/terms" data-link>
        ${icon('file-text', 'icon-sm')}<span>${t('terms')}</span>${icon('chevron-right', 'icon-sm')}
      </a>
    </div>

    <button type="button" id="st-logout" class="iso-btn iso-btn--secondary iso-btn--pill iso-btn--block iso-act" style="margin-top:var(--space-2);">
      ${icon('logout', 'icon-sm')}<span>${t('sign_out')}</span>
    </button>
  `, { showBack: true, backHref, title: t('settings_title') });

  bindGlobalUiHelpers();
  document.getElementById('st-theme-row').onclick = () => {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.getElementById('st-theme-val').textContent = next === 'dark' ? t('dark') : t('light');
  };
  document.getElementById('st-lang-row').onclick = () => {
    setLang(getLang() === 'bn' ? 'en' : 'bn');
  };
  document.getElementById('st-logout').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearLocalAuthState();
    navigate('/login', { replace: true });
  };
}

/* === /hub === */
export async function renderHub() {
  state.uiScope = 'hub';
  let data;
  try { data = await api('/api/hub'); }
  catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/login', { replace: true });
  }

  const u = data.user;

  if (data.case === 1) {
    const m = data.activeMess;
    root().innerHTML = hubShell(`
      ${hubHeaderRow(u, u.email)}

      <section class="hub-mess-hero">
        <div class="row-between" style="align-items:flex-start;">
          <div style="display:grid;gap:4px;">
            <span class="hub-mess-hero__badge">${esc(m.role === 'manager' ? 'Manager' : 'Member')}</span>
            <h2 class="t-title-lg" style="color:#FFFFFF;margin-top:4px;">${esc(m.name)}</h2>
            <p class="hub-mess-hero__meta">${esc(m.uniqueCode)} · ${esc(m.roomLabel)} · ${m.memberCount} members</p>
          </div>
          <div class="text-right">
            <span class="hub-mess-hero__meta">Due</span>
            <p class="hub-mess-hero__due num">${formatTaka(m.netDuePaisa)}</p>
          </div>
        </div>
        ${m.pendingLeave ? `<p class="t-caption" style="background:rgba(255,255,255,0.16);padding:8px 12px;border-radius:10px;">Leave pending (last day: ${esc(m.pendingLeave.last_day)})</p>` : ''}
        <div class="grid-two">
          <a href="/app/home" data-link class="iso-btn iso-btn--open iso-act">${t('open_mess')}</a>
          <a href="/mess/leave" data-link class="iso-btn iso-btn--leave iso-act">${t('leave')}</a>
        </div>
      </section>

      <div class="hub-cta-stack">
        <a href="/mess/join" data-link class="iso-btn iso-btn--secondary iso-btn--block iso-act">${t('join_mess')}</a>
        <a href="/mess/create" data-link class="iso-btn iso-btn--secondary iso-btn--block iso-act">${t('create_new_mess')}</a>
      </div>
    `, { unreadNotifs: data.unreadNotifs || 0 });
    bindGlobalUiHelpers();
    return;
  }

  // Case 2: No active mess
  const n = data.notice;
  let statusCard = '';
  if (n?.status === 'pending') {
    statusCard = `<div class="iso-card stack-sm" style="border-radius:1.25rem;">
      <div class="row-between">
        <span class="badge badge--warning">Pending approval</span>
        <span class="t-caption muted" id="pending-timer">Expires soon</span>
      </div>
      <div>
        <strong class="t-title-md">${esc(n.messName)} (${esc(n.messCode)})</strong>
        <p class="t-caption secondary">Sent ${esc(formatDateTime(n.createdAt))}. Waiting for manager approval.</p>
      </div>
      <div id="hub-msg"></div>
      <div class="grid-two">
        <button type="button" id="btn-remind" class="iso-btn iso-btn--secondary iso-act" ${n.canRemind ? '' : 'disabled'}>${n.canRemind ? 'Remind' : 'Reminded'}</button>
        <button type="button" id="btn-cancel-req" class="iso-btn iso-btn--danger iso-act">Cancel</button>
      </div>
    </div>`;
  } else if (n?.status === 'declined' || n?.status === 'expired') {
    statusCard = noticeBox('warning', `Your request to join ${n.messName} was ${n.status}. You can request again anytime.`);
  } else if (n?.status === 'removed') {
    statusCard = `<div class="iso-card stack-sm" style="border-radius:1.25rem;">
      ${noticeBox('danger', `You were removed from ${n.messName}.`)}
      <div class="row-between">
        <span class="t-caption">Final balance: <strong class="num">${formatTaka(n.outstandingPaisa)}</strong></span>
        <a href="/account/mess-history/${esc(n.messId)}" data-link class="t-label" style="text-decoration:underline;">View</a>
      </div>
    </div>`;
  } else {
    statusCard = `<section class="hub-empty-card">
      <strong class="t-title-md" style="color:#FFFFFF;">${t('no_active_mess')}</strong>
      <p class="t-caption">${t('no_active_mess_sub')}</p>
    </section>`;
  }

  root().innerHTML = hubShell(`
    ${hubHeaderRow(u, u.email)}
    ${statusCard}
    <div class="hub-cta-stack">
      <a href="/mess/join" data-link class="iso-btn iso-btn--primary iso-btn--block iso-act">${t('join_mess')}</a>
      <a href="/mess/create" data-link class="iso-btn iso-btn--secondary iso-btn--block iso-act">${t('create_new_mess')}</a>
    </div>
    ${state.features?.demoMode ? `<p class="t-caption muted text-center">Demo mess: <strong>GREEN-26</strong> · password <strong>greenhouse-join-2026</strong></p>` : ''}
  `, { unreadNotifs: data.unreadNotifs || 0 });
  bindGlobalUiHelpers();

  if (n?.status === 'pending') {
    const tEl = document.getElementById('pending-timer');
    const expMs = new Date(n.expiresAt).getTime();
    const tick = () => { if (tEl) tEl.textContent = `Expires in ${formatCountdown(expMs - Date.now())}`; };
    tick();
    const iv = setInterval(tick, 1000);
    document.getElementById('btn-remind').onclick = async () => {
      try {
        const res = await api('/api/mess/pending/remind', { method: 'POST' });
        showToast(res.message);
        renderHub();
      } catch (err) {
        document.getElementById('hub-msg').innerHTML = noticeBox('warning', err.message);
      }
    };
    document.getElementById('btn-cancel-req').onclick = async () => {
      await api('/api/mess/pending/cancel', { method: 'POST' });
      showToast('Join request cancelled.');
      renderHub();
    };
    return () => clearInterval(iv);
  }
}

/* === /mess/join === */
export function renderMessJoin({ query }) {
  const inviteToken = query.invite || '';
  let previewData = null;

  root().innerHTML = authLayout({
    title: 'Join a mess',
    subtitle: inviteToken ? 'Review the mess rules before sending your request.' : 'Enter the Mess ID and join password shared by your manager.',
    backHref: '/hub',
    body: `
      <div class="iso-card auth-card">
        <div id="mj-err"></div>
        <form id="mj-lookup-form" class="stack" ${inviteToken ? 'hidden' : ''}>
          <div class="field-group">
            <label class="field-label" for="mj-code">Unique Mess ID</label>
            <input class="iso-field" id="mj-code" placeholder="GREEN-26" required>
          </div>
          ${passwordField({ id: 'mj-pw', name: 'messPassword', label: 'Mess password', autocomplete: 'off' })}
          <button type="submit" class="iso-btn iso-btn--primary iso-btn--block iso-act">Preview mess & rules</button>
        </form>
        <div id="mj-rules-box" class="stack" hidden></div>
      </div>
    `,
  });
  bindGlobalUiHelpers();

  const errBox = document.getElementById('mj-err');
  const rulesBox = document.getElementById('mj-rules-box');

  const showRules = (data, creds) => {
    previewData = data;
    document.getElementById('mj-lookup-form').hidden = true;
    rulesBox.hidden = false;
    rulesBox.innerHTML = `
      <div>
        <span class="badge badge--info">Rules v${data.ruleVersion}</span>
        <h2 class="t-title-lg" style="margin-top:var(--space-1);">${esc(data.mess.name)}</h2>
        <p class="t-caption muted">ID: ${esc(data.mess.uniqueCode)} · Meal cut-off: ${esc(data.mess.mealCutoffTime)}</p>
      </div>
      ${data.priorBalancePaisa ? noticeBox('warning', `Previous balance in this mess: ${formatTaka(data.priorBalancePaisa)}. It carries over if you rejoin.`) : ''}
      <div class="list-group">
        ${data.rules.map((r) => `<div class="iso-row iso-row--no-icon">
          <div><strong class="t-body">${esc(r.item_name)}</strong><p class="t-caption muted">${esc(r.charge_type)} · split ${esc(r.split_method)}</p></div>
          <span class="badge badge--neutral">Leave: ${esc(r.leave_policy.replace('_', ' '))}</span>
        </div>`).join('')}
      </div>
      <label class="check-row">
        <input type="checkbox" id="mj-agree">
        <span class="t-caption">I agree to these mess rules (v${data.ruleVersion}). My request still requires manager approval.</span>
      </label>
      <button type="button" id="mj-submit" class="iso-btn iso-btn--primary iso-btn--block iso-act">Send join request</button>
    `;
    document.getElementById('mj-submit').onclick = async () => {
      if (!document.getElementById('mj-agree').checked) {
        errBox.innerHTML = noticeBox('warning', 'Please accept the mess rules first.');
        return;
      }
      try {
        await api('/api/mess/join', { method: 'POST', body: { ...creds, acceptedRules: true } });
        showToast('Join request sent to the manager!');
        navigate('/hub', { replace: true });
      } catch (err) {
        errBox.innerHTML = noticeBox('danger', err.message);
      }
    };
  };

  if (inviteToken) {
    api('/api/mess/join/preview', { method: 'POST', body: { inviteToken } })
      .then((d) => showRules(d, { inviteToken }))
      .catch((err) => { errBox.innerHTML = noticeBox('danger', err.message); });
  }

  document.getElementById('mj-lookup-form').onsubmit = async (e) => {
    e.preventDefault();
    errBox.innerHTML = '';
    const messCode = document.getElementById('mj-code').value.trim();
    const messPassword = document.getElementById('mj-pw').value;
    try {
      const d = await api('/api/mess/join/preview', { method: 'POST', body: { messCode, messPassword } });
      showRules(d, { messCode, messPassword });
    } catch (err) {
      errBox.innerHTML = noticeBox('danger', err.message);
    }
  };
}

/* === /mess/create === */
export function renderMessCreate() {
  root().innerHTML = authLayout({
    title: 'Create a new mess',
    subtitle: 'If you have a pending join request, creating a mess cancels it automatically.',
    backHref: '/hub',
    body: `
      <div class="iso-card auth-card">
        <div id="mc-err"></div>
        <form id="mc-form" class="stack">
          <div class="field-group">
            <label class="field-label" for="mc-name">Mess name</label>
            <input class="iso-field" id="mc-name" placeholder="Lake View Mess" required>
          </div>
          <div class="field-group">
            <label class="field-label" for="mc-code">Unique Mess ID</label>
            <input class="iso-field" id="mc-code" placeholder="LAKE-26" required>
            <span class="field-help">4–24 letters, numbers, or dashes.</span>
          </div>
          <div class="field-group">
            <label class="field-label" for="mc-pay">bKash / Payment number (optional)</label>
            <input class="iso-field" id="mc-pay" placeholder="01711-000000">
          </div>
          ${passwordField({ id: 'mc-pw', name: 'password', label: 'Mess join password (8+ mixed chars)', autocomplete: 'new-password', placeholder: 'e.g. Lake@2026' })}
          ${passwordField({ id: 'mc-pw2', name: 'confirmPassword', label: 'Confirm mess password', autocomplete: 'new-password' })}
          <button type="submit" class="iso-btn iso-btn--primary iso-btn--block iso-act">Create mess with default rules</button>
        </form>
      </div>
    `,
  });
  bindGlobalUiHelpers();
  document.getElementById('mc-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/mess/create', {
        method: 'POST',
        body: {
          name: document.getElementById('mc-name').value.trim(),
          uniqueCode: document.getElementById('mc-code').value.trim(),
          paymentNumber: document.getElementById('mc-pay').value.trim(),
          password: document.getElementById('mc-pw').value,
          confirmPassword: document.getElementById('mc-pw2').value,
        },
      });
      state.lastCreatedMess = res.mess;
      syncMessToFirestore(res.mess);
      await refreshSession();
      navigate('/mess/created', { replace: true });
    } catch (err) {
      document.getElementById('mc-err').innerHTML = noticeBox('danger', err.message);
    }
  };
}

/* === /mess/created === */
export function renderMessCreated() {
  const m = state.lastCreatedMess;
  if (!m) return navigate('/hub', { replace: true });
  const fullLink = `${location.origin}${m.inviteLink}`;
  root().innerHTML = authLayout({
    title: `${m.name} is ready`,
    subtitle: 'Share the Mess ID or password-free expiring invite link. You still approve every join request.',
    body: `
      <div class="iso-card stack">
        <div>
          <span class="t-caption muted">Unique Mess ID</span>
          <div class="row-between">
            <strong class="t-kpi num">${esc(m.uniqueCode)}</strong>
            <button type="button" class="iso-btn iso-btn--quiet iso-act" data-copy="${esc(m.uniqueCode)}">Copy</button>
          </div>
        </div>
        <div style="border-top:var(--line-divider);padding-top:var(--space-3);">
          <span class="t-caption muted">Invite link (no password, expires ${esc(formatDateTime(m.inviteExpiresAt))})</span>
          <div class="row-between">
            <code class="t-caption truncate" style="max-width:14rem;">${esc(fullLink)}</code>
            <button type="button" class="iso-btn iso-btn--quiet iso-act" data-copy="${esc(fullLink)}">Copy</button>
          </div>
        </div>
        <a href="/app/home" data-link class="iso-btn iso-btn--primary iso-btn--block iso-act">Open mess dashboard</a>
      </div>
    `,
  });
  bindGlobalUiHelpers();
  document.querySelectorAll('[data-copy]').forEach((b) => {
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
      catch { b.textContent = 'Select'; }
    };
  });
}
