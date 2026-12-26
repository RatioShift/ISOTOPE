/* Profile, Mess History & Account Security pages (Page tree section 4) */
import { api, state, refreshSession, clearLocalAuthState } from '../../core/api.js';
import { syncUserToFirestore } from '../../core/firebase.js';
import { navigate } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { esc, formatTaka, formatDateTime, formatDate } from '../../ui/format.js';
import {
  authLayout, passwordField, noticeBox, bindGlobalUiHelpers, showToast, avatarHtml,
} from '../../ui/components.js';
import { t } from '../../ui/i18n.js';

const root = () => document.getElementById('root');

/* === /account/profile (Profile Overview — shows full identity, current mess & Edit button) === */
export async function renderProfileOverview() {
  if (!state.user) {
    const me = await refreshSession();
    if (!me.authenticated) return navigate('/login', { replace: true });
  }
  const u = state.user;
  const m = state.membership;
  const initial = (u.fullName || u.email || 'U').trim()[0].toUpperCase();
  const backHref = m ? '/app/home' : '/hub';
  const row = (label, val) => val
    ? `<div class="iso-row iso-row--no-icon"><span class="t-caption muted">${esc(label)}</span><strong class="t-body text-right">${esc(val)}</strong></div>`
    : '';

  root().innerHTML = `<div class="hub-shell">
    <header class="hub-nav">
      <div class="hub-nav__inner">
        <a class="iso-icon-btn iso-act" href="${esc(backHref)}" data-link aria-label="Back">${icon('arrow-left', 'icon-sm')}</a>
        <strong class="t-title-md">${t('my_profile')}</strong>
        <a class="iso-icon-btn iso-act" href="/onboarding/profile" data-link aria-label="${t('edit_profile')}" title="${t('edit_profile')}">${icon('user', 'icon-sm')}</a>
      </div>
    </header>
    <main class="hub-main">
      <section class="settings-profile-head">
        ${avatarHtml(u, { className: 'hub-avatar-lg', style: 'width:5rem;height:5rem;font-size:1.95rem;' })}
        <div style="min-width:0;max-width:100%;">
          <strong class="t-title-lg" style="display:block;">${esc(u.fullName)}</strong>
          <p class="t-caption muted truncate">${esc(u.email)}</p>
        </div>
        ${u.bio ? `<p class="t-caption secondary" style="max-width:22rem;">${esc(u.bio)}</p>` : ''}
        <a href="/onboarding/profile" data-link class="iso-btn iso-btn--primary iso-btn--pill iso-act" style="min-height:2.75rem;padding-inline:var(--space-5);margin-top:var(--space-1);">
          ${t('edit_profile')}
        </a>
      </section>

      <p class="settings-group-label">Current Mess</p>
      <div class="iso-card" style="border-radius:1.25rem;">
        ${m ? `
          <div class="row-between">
            <div>
              <span class="badge badge--info">${esc(m.role === 'manager' ? 'Manager' : 'Member')}</span>
              <strong class="t-title-md" style="display:block;margin-top:4px;">${esc(m.messName)}</strong>
              <p class="t-caption muted">${esc(m.messCode)} · ${esc(m.roomLabel || 'Room 1')}</p>
            </div>
            <a href="/app/mess" data-link class="iso-btn iso-btn--secondary iso-btn--pill iso-act" style="min-height:2.5rem;">View mess</a>
          </div>
        ` : `<div class="row-between"><span class="t-body muted">Not in an active mess</span><a href="/hub" data-link class="iso-btn iso-btn--secondary iso-btn--pill iso-act" style="min-height:2.5rem;">Hub</a></div>`}
      </div>

      <p class="settings-group-label">Personal &amp; Contact</p>
      <div class="list-group">
        ${row('Mobile', u.phone || 'Not added')}
        ${row('Alt / WhatsApp', u.altPhone)}
        ${row('Blood group', u.bloodGroup)}
        ${row('Occupation', u.occupation)}
        ${row('Date of birth', u.dateOfBirth)}
        ${row('Present address', u.address)}
        ${row('Permanent address', u.permanentAddress)}
        ${row('Emergency contact', [u.emergencyContactName, u.emergencyContactPhone].filter(Boolean).join(' · '))}
      </div>
    </main>
  </div>`;
  bindGlobalUiHelpers();
}

/* === /onboarding/profile === */
export function renderProfileEdit() {
  if (!state.user) return navigate('/login', { replace: true });
  const u = state.user;
  const initial = (u.fullName || u.email || 'U').trim()[0].toUpperCase();
  const bloodGroups = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const backHref = '/account/profile';

  root().innerHTML = `<div class="hub-shell">
    <header class="hub-nav">
      <div class="hub-nav__inner">
        <a class="iso-icon-btn iso-act" href="${esc(backHref)}" data-link aria-label="Back">${icon('arrow-left', 'icon-sm')}</a>
        <strong class="t-title-md">${t('edit_profile_title')}</strong>
        <span style="width:2.5rem;" aria-hidden="true"></span>
      </div>
    </header>
    <main class="hub-main">
      <section class="settings-profile-head" style="padding-block:var(--space-1) var(--space-2);">
        ${avatarHtml(u, { className: 'hub-avatar-lg', style: 'width:4.5rem;height:4.5rem;font-size:1.7rem;' })}
        <div style="min-width:0;max-width:100%;">
          <strong class="t-title-md" style="display:block;">${esc(u.fullName)}</strong>
          <p class="t-caption muted truncate">${esc(u.email)}</p>
        </div>
      </section>

      <div id="pr-msg"></div>

      <form id="pr-form" class="stack" style="gap:var(--space-4);">
        <p class="settings-group-label">Basic identity</p>
        <div class="iso-card stack-sm" style="border-radius:1.25rem;gap:var(--space-3);">
          <div class="field-group">
            <label class="field-label" for="pr-name">Full name</label>
            <input class="iso-field" id="pr-name" value="${esc(u.fullName)}" required>
          </div>
          <div class="grid-two" style="gap:var(--space-2);">
            <div class="field-group">
              <label class="field-label" for="pr-blood">Blood group</label>
              <select class="iso-field" id="pr-blood">
                ${bloodGroups.map((bg) => `<option value="${bg}" ${u.bloodGroup === bg ? 'selected' : ''}>${bg || 'Select'}</option>`).join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="pr-dob">Date of birth</label>
              <input class="iso-field" id="pr-dob" type="date" value="${esc(u.dateOfBirth || '')}" disabled title="Locked for age & PDPA compliance">
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="pr-occ">Occupation / University</label>
            <input class="iso-field" id="pr-occ" value="${esc(u.occupation || '')}" placeholder="e.g. Student, BUET / Software Engineer">
          </div>
          <div class="field-group">
            <label class="field-label" for="pr-bio">Short bio (optional)</label>
            <input class="iso-field" id="pr-bio" value="${esc(u.bio || '')}" placeholder="e.g. Quiet roommate, prefers early dinner">
          </div>
        </div>

        <p class="settings-group-label">Contact details</p>
        <div class="iso-card stack-sm" style="border-radius:1.25rem;gap:var(--space-3);">
          <div class="field-group">
            <label class="field-label" for="pr-phone">Primary mobile number</label>
            <input class="iso-field" id="pr-phone" type="tel" inputmode="tel" value="${esc(u.phone || '')}" placeholder="01711-223344">
          </div>
          <div class="field-group">
            <label class="field-label" for="pr-alt-phone">Optional / WhatsApp number</label>
            <input class="iso-field" id="pr-alt-phone" type="tel" inputmode="tel" value="${esc(u.altPhone || '')}" placeholder="01811-000000">
          </div>
        </div>

        <p class="settings-group-label">Address &amp; emergency</p>
        <div class="iso-card stack-sm" style="border-radius:1.25rem;gap:var(--space-3);">
          <div class="field-group">
            <label class="field-label" for="pr-addr">Present address</label>
            <input class="iso-field" id="pr-addr" value="${esc(u.address || '')}" placeholder="House, road, area (e.g. Mirpur 10, Dhaka)">
          </div>
          <div class="field-group">
            <label class="field-label" for="pr-paddr">Permanent address (home district)</label>
            <input class="iso-field" id="pr-paddr" value="${esc(u.permanentAddress || '')}" placeholder="Village/town, district">
          </div>
          <div class="grid-two" style="gap:var(--space-2);">
            <div class="field-group">
              <label class="field-label" for="pr-em-name">Emergency contact</label>
              <input class="iso-field" id="pr-em-name" value="${esc(u.emergencyContactName || '')}" placeholder="Name (e.g. Father)">
            </div>
            <div class="field-group">
              <label class="field-label" for="pr-em-phone">Emergency phone</label>
              <input class="iso-field" id="pr-em-phone" type="tel" inputmode="tel" value="${esc(u.emergencyContactPhone || '')}" placeholder="017XX-XXXXXX">
            </div>
          </div>
        </div>

        <button type="submit" class="iso-btn iso-btn--primary iso-btn--pill iso-btn--block iso-act" style="min-height:3.125rem;">${t('save_profile')}</button>
      </form>

      <p class="settings-group-label">Account email (verified)</p>
      <div class="iso-card stack-sm" style="border-radius:1.25rem;gap:var(--space-3);">
        <div id="em-msg"></div>
        <p class="t-caption secondary">Current: <strong>${esc(u.email)}</strong>. Changing email requires a 6-digit code on the new address and sends a security alert to the old one.</p>
        <div class="field-group">
          <label class="field-label" for="em-new">New email address</label>
          <input class="iso-field" id="em-new" type="email" placeholder="new@example.com">
        </div>
        <button id="em-send" type="button" class="iso-btn iso-btn--secondary iso-btn--pill iso-btn--block iso-act">Send code to new email</button>
        <div id="em-confirm-wrap" class="stack-sm" hidden>
          <label class="field-label" for="em-code">6-digit code</label>
          <input class="iso-field t-kpi text-center num" id="em-code" maxlength="6" inputmode="numeric" placeholder="000000">
          <button id="em-confirm" type="button" class="iso-btn iso-btn--primary iso-btn--pill iso-btn--block iso-act">Confirm email change</button>
        </div>
      </div>
    </main>
  </div>`;
  bindGlobalUiHelpers();

  document.getElementById('pr-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/account/profile', {
        method: 'POST',
        body: {
          fullName: document.getElementById('pr-name').value.trim(),
          bloodGroup: document.getElementById('pr-blood').value,
          occupation: document.getElementById('pr-occ').value.trim(),
          bio: document.getElementById('pr-bio').value.trim(),
          phone: document.getElementById('pr-phone').value.trim(),
          altPhone: document.getElementById('pr-alt-phone').value.trim(),
          address: document.getElementById('pr-addr').value.trim(),
          permanentAddress: document.getElementById('pr-paddr').value.trim(),
          emergencyContactName: document.getElementById('pr-em-name').value.trim(),
          emergencyContactPhone: document.getElementById('pr-em-phone').value.trim(),
        },
      });
      await refreshSession();
      syncUserToFirestore(state.user);
      showToast('Profile saved.');
      navigate('/account/profile');
    } catch (err) {
      document.getElementById('pr-msg').innerHTML = noticeBox('danger', err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  document.getElementById('em-send').onclick = async () => {
    try {
      await api('/api/account/email/request-change', { method: 'POST', body: { newEmail: document.getElementById('em-new').value.trim() } });
      document.getElementById('em-confirm-wrap').hidden = false;
      document.getElementById('em-msg').innerHTML = noticeBox('success', 'Code sent to new email! Open Dev Email Outbox.');
    } catch (err) {
      document.getElementById('em-msg').innerHTML = noticeBox('danger', err.message);
    }
  };

  document.getElementById('em-confirm').onclick = async () => {
    try {
      await api('/api/account/email/confirm-change', {
        method: 'POST',
        body: { newEmail: document.getElementById('em-new').value.trim(), code: document.getElementById('em-code').value.trim() },
      });
      await refreshSession();
      showToast('Email updated! Old email notified.');
      renderProfileEdit();
    } catch (err) {
      document.getElementById('em-msg').innerHTML = noticeBox('danger', err.message);
    }
  };
}

/* === /account/mess-history === */
export async function renderMessHistory() {
  const data = await api('/api/account/mess-history');
  root().innerHTML = authLayout({
    title: 'Mess history',
    subtitle: 'Read-only archive of your past and current messes. Only you can see your personal ledger.',
    backHref: state.membership ? '/app/more' : '/hub',
    body: `<div class="list-group">
      ${data.history.map((h) => `<a class="iso-row iso-row--no-icon iso-act" href="/account/mess-history/${esc(h.mess_id)}" data-link>
        <div>
          <strong class="t-body">${esc(h.mess_name)}</strong>
          <p class="t-caption muted">${esc(h.unique_code)} · ${esc(h.role)} · ${esc(h.status)}</p>
        </div>
        <div class="text-right">
          <strong class="t-amount num">${formatTaka(h.balance_paisa)}</strong>
          <p class="t-caption muted">${h.balance_paisa === 0 ? 'Settled' : 'Remaining'}</p>
        </div>
      </a>`).join('') || `<div class="iso-row iso-row--no-icon"><span class="muted">No mess history yet.</span></div>`}
    </div>`,
  });
  bindGlobalUiHelpers();
}

/* === /account/mess-history/:id === */
export async function renderMessHistoryDetail({ params }) {
  let data;
  try { data = await api(`/api/account/mess-history/${encodeURIComponent(params.id)}`); }
  catch (err) { return root().innerHTML = authLayout({ title: 'Not found', backHref: '/account/mess-history', body: noticeBox('danger', err.message) }); }

  root().innerHTML = authLayout({
    title: data.mess.mess_name,
    subtitle: `${data.mess.unique_code} · Read-only personal ledger (${data.mess.status})`,
    backHref: '/account/mess-history',
    body: `<div class="list-group">
      ${data.entries.map((e) => `<div class="iso-row iso-row--no-icon">
        <div>
          <strong class="t-body">${esc(e.title)}</strong>
          <p class="t-caption muted">${esc(e.billing_month)} · ${esc(e.category)} · ${esc(e.payment_state)}${e.is_locked ? ' · locked' : ''}</p>
          ${e.dispute_status === 'open' ? `<p class="t-caption" style="color:var(--status-warning-fg);">Dispute open: ${esc(e.dispute_note)}</p>` : ''}
        </div>
        <div class="text-right stack-sm" style="justify-items:end;">
          <strong class="t-amount num">${formatTaka(e.amount_paisa)}</strong>
          ${e.dispute_status === 'none' ? `<button class="iso-btn iso-btn--quiet iso-act" style="min-height:32px;padding:0;" data-dispute="${esc(e.id)}">Dispute</button>` : ''}
        </div>
      </div>`).join('')}
    </div>`,
  });
  bindGlobalUiHelpers();
  document.querySelectorAll('[data-dispute]').forEach((b) => b.onclick = async () => {
    const note = prompt('Write why you are disputing this ledger entry:');
    if (!note) return;
    try {
      await api(`/api/account/mess-history/${encodeURIComponent(params.id)}/dispute`, { method: 'POST', body: { entryId: b.dataset.dispute, note } });
      showToast('Dispute recorded.');
      renderMessHistoryDetail({ params });
    } catch (err) { showToast(err.message); }
  });
}

/* === /account/security === */
export async function renderAccountSecurity() {
  const data = await api('/api/account/security');
  const u = data.user;
  root().innerHTML = authLayout({
    title: 'Account security',
    subtitle: 'Manage sign-in methods, active devices, data export, and account deletion.',
    backHref: state.membership ? '/app/more' : '/hub',
    body: `
      <div class="iso-card stack">
        <div id="sec-msg"></div>
        <h2 class="t-title-md">Password & Passkey</h2>
        <div class="row-between">
          <div><strong class="t-body">Passkey</strong><p class="t-caption muted">${u.hasPasskey ? esc(u.passkeyLabel || 'Enabled') : 'Not enabled yet'}</p></div>
          <button id="sec-pk" class="iso-btn iso-btn--secondary iso-act">${u.hasPasskey ? 'Remove' : 'Add passkey'}</button>
        </div>
        <div class="stack-sm" style="border-top:var(--line-divider);padding-top:var(--space-3);">
          <div class="row-between">
            <div><strong class="t-body">Google Authenticator (2FA)</strong><p class="t-caption muted">${u.hasTotp ? 'Enabled — 6-digit app code' : 'Not enabled yet'}</p></div>
            <button id="sec-totp-btn" class="iso-btn iso-btn--secondary iso-act">${u.hasTotp ? 'Disable' : 'Set up'}</button>
          </div>
          <div id="sec-totp-setup" class="stack-sm" hidden></div>
        </div>
        <div class="row-between" style="border-top:var(--line-divider);padding-top:var(--space-3);">
          <div><strong class="t-body">Google account</strong><p class="t-caption muted">${u.hasGoogle ? 'Linked' : 'Not linked'}</p></div>
          <button id="sec-gg" class="iso-btn iso-btn--secondary iso-act">${u.hasGoogle ? 'Unlink' : 'Link Google'}</button>
        </div>
        <form id="sec-pw-form" class="stack-sm" style="border-top:var(--line-divider);padding-top:var(--space-3);">
          ${u.hasPassword ? passwordField({ id: 'sec-cur-pw', name: 'currentPassword', label: 'Current password' }) : ''}
          ${passwordField({ id: 'sec-new-pw', name: 'newPassword', label: 'New password (8+ mixed chars)', autocomplete: 'new-password', placeholder: 'e.g. Dhaka@2026' })}
          <button type="submit" class="iso-btn iso-btn--primary iso-act">Update password</button>
        </form>
      </div>

      <div class="iso-card stack-sm">
        <div class="row-between">
          <h2 class="t-title-md">Active devices (${data.sessions.length})</h2>
          <button id="sec-revoke-all" class="iso-btn iso-btn--quiet iso-act">Log out others</button>
        </div>
        <div class="list-group">
          ${data.sessions.map((s) => `<div class="iso-row iso-row--no-icon">
            <div style="min-width:0;">
              <strong class="t-caption truncate" style="display:block;">${esc(s.userAgent.slice(0, 42))}</strong>
              <p class="t-caption muted">${esc(formatDateTime(s.lastActiveAt))}${s.isCurrent ? ' · This device' : ''}</p>
            </div>
            ${s.isCurrent
              ? `<span class="badge badge--success">Current</span>`
              : `<button class="iso-btn iso-btn--quiet iso-act" data-rev="${esc(s.id)}">Sign out</button>`}
          </div>`).join('')}
        </div>
        <button id="sec-logout" class="iso-btn iso-btn--secondary iso-btn--block iso-act">${icon('logout', 'icon-sm')}<span>Sign out of this device</span></button>
      </div>

      <div class="iso-card stack-sm">
        <h2 class="t-title-md">Your data & account</h2>
        <button id="sec-export" class="iso-btn iso-btn--secondary iso-btn--block iso-act">${icon('download', 'icon-sm')}<span>Download my data (JSON)</span></button>
        <button id="sec-delete" class="iso-btn iso-btn--danger iso-btn--block iso-act">${icon('trash-2', 'icon-sm')}<span>Delete account</span></button>
        <p class="t-caption muted">You must leave any active mess before deleting your account.</p>
      </div>
    `,
  });
  bindGlobalUiHelpers();
  const msg = document.getElementById('sec-msg');

  document.getElementById('sec-pk').onclick = async () => {
    try {
      const enable = !u.hasPasskey;
      const reauthPassword = enable ? undefined : prompt('Confirm your password to remove passkey:');
      await api('/api/account/security/passkey', { method: 'POST', body: { enable, reauthPassword } });
      await refreshSession();
      showToast(enable ? 'Passkey added!' : 'Passkey removed.');
      renderAccountSecurity();
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };

  document.getElementById('sec-totp-btn').onclick = async () => {
    msg.innerHTML = '';
    if (u.hasTotp) {
      const reauthPassword = prompt('Confirm your password to disable Google Authenticator:');
      if (!reauthPassword) return;
      try {
        await api('/api/account/security/totp/disable', { method: 'POST', body: { reauthPassword } });
        await refreshSession();
        showToast('Google Authenticator disabled.');
        renderAccountSecurity();
      } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
      return;
    }
    try {
      const res = await api('/api/account/security/totp/setup', { method: 'POST' });
      const box = document.getElementById('sec-totp-setup');
      box.hidden = false;
      box.innerHTML = `
        <p class="t-caption secondary">Add this key manually in Google Authenticator (TOTP, 6 digits, 30s):</p>
        <code class="t-amount num" style="background:var(--bg-surface-subtle);padding:var(--space-2) var(--space-3);border-radius:var(--radius-chip);word-break:break-all;">${esc(res.secret)}</code>
        ${state.features?.demoMode ? `<p class="t-caption muted">Local demo live code right now: <strong class="num">${esc(res.currentDemoCode)}</strong></p>` : ''}
        <input class="iso-field t-kpi text-center num" id="sec-totp-code" maxlength="6" inputmode="numeric" placeholder="000000">
        <button type="button" id="sec-totp-confirm" class="iso-btn iso-btn--primary iso-act">Confirm &amp; enable 2FA</button>
      `;
      document.getElementById('sec-totp-confirm').onclick = async () => {
        try {
          await api('/api/account/security/totp/enable', { method: 'POST', body: { code: document.getElementById('sec-totp-code').value.trim() } });
          await refreshSession();
          showToast('Google Authenticator enabled!');
          renderAccountSecurity();
        } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
      };
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };

  document.getElementById('sec-gg').onclick = async () => {
    const reauthPassword = prompt(u.hasPassword ? 'Confirm your password:' : 'Type CONFIRM:');
    if (!reauthPassword) return;
    try {
      await api('/api/account/security/google', { method: 'POST', body: { link: !u.hasGoogle, reauthPassword } });
      await refreshSession();
      renderAccountSecurity();
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };

  document.getElementById('sec-pw-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/account/security/password', {
        method: 'POST',
        body: {
          currentPassword: document.getElementById('sec-cur-pw')?.value,
          newPassword: document.getElementById('sec-new-pw').value,
        },
      });
      msg.innerHTML = noticeBox('success', res.message);
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };

  document.getElementById('sec-revoke-all').onclick = async () => {
    await api('/api/account/security/sessions/revoke-all', { method: 'POST' });
    showToast('Logged out all other devices.');
    renderAccountSecurity();
  };

  document.querySelectorAll('[data-rev]').forEach((b) => b.onclick = async () => {
    await api(`/api/account/security/sessions/${b.dataset.rev}/revoke`, { method: 'POST' });
    renderAccountSecurity();
  });

  document.getElementById('sec-logout').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    clearLocalAuthState();
    navigate('/login', { replace: true });
  };

  document.getElementById('sec-export').onclick = async () => {
    const payload = await api('/api/account/export');
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `isotope-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('Data downloaded.');
  };

  document.getElementById('sec-delete').onclick = async () => {
    const reauthPassword = prompt('To delete your account, confirm your password (leave any active mess first):');
    if (!reauthPassword) return;
    try {
      await api('/api/account/delete', { method: 'POST', body: { reauthPassword } });
      clearLocalAuthState();
      showToast('Account deleted.');
      navigate('/login', { replace: true });
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };
}
