/* Leave & Manager Operations pages (Page tree section 3) */
import { api, refreshSession } from '../../core/api.js';
import { navigate } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { esc, formatTaka, formatDate, formatDateTime } from '../../ui/format.js';
import {
  authLayout, passwordField, noticeBox, bindGlobalUiHelpers, showToast,
} from '../../ui/components.js';
import { renderDatePicker, bindDatePicker, getDatePickerValue } from '../../ui/date-picker.js';

const root = () => document.getElementById('root');

/* === /mess/leave === */
export async function renderLeave() {
  let data;
  try { data = await api('/api/mess/leave/preview'); }
  catch (err) {
    if (err.extra?.redirect) return navigate(err.extra.redirect, { replace: true });
    return navigate('/hub', { replace: true });
  }

  if (data.isManager) {
    root().innerHTML = authLayout({
      title: 'Transfer before leaving',
      subtitle: `${data.messName} cannot be left without a manager.`,
      backHref: '/hub',
      body: `<div class="iso-card stack">
        ${noticeBox('warning', 'Managers are not auto-released. Hand over responsibility to another member, or close the mess if you are the sole member.')}
        <div class="grid-two">
          <a href="/app/mess/transfer" data-link class="iso-btn iso-btn--primary iso-act">Transfer manager</a>
          <a href="/app/mess/close" data-link class="iso-btn iso-btn--danger iso-act">Close mess</a>
        </div>
      </div>`,
    });
    bindGlobalUiHelpers();
    return;
  }

  const ex = data.existingRequest;
  root().innerHTML = authLayout({
    title: `Leave ${data.messName}`,
    subtitle: 'Leaving the mess and settling balances are tracked separately.',
    backHref: '/hub',
    body: ex ? `
      <div class="iso-card stack">
        <span class="badge badge--warning">Pending release</span>
        <p class="t-body">Last day: <strong>${esc(ex.last_day)}</strong></p>
        <p class="t-caption secondary">Auto-releases after 72 hours (not before last day): <strong>${esc(formatDateTime(ex.auto_release_at))}</strong>. Final bill deadline: ${esc(ex.final_bill_deadline)}.</p>
        ${ex.objection_note ? noticeBox('info', `Manager note: ${ex.objection_note} (does not block release)`) : ''}
        <div class="list-group">
          <div class="iso-row iso-row--no-icon"><span>Estimated due</span><strong class="t-amount num">${formatTaka(ex.preview_due_paisa)}</strong></div>
          <div class="iso-row iso-row--no-icon"><span>Fixed bills (month)</span><strong class="t-amount num">${formatTaka(ex.preview_fixed_paisa)}</strong></div>
          <div class="iso-row iso-row--no-icon"><span>Bazar credit</span><strong class="t-amount num">${formatTaka(-ex.preview_credit_paisa)}</strong></div>
        </div>
        <button type="button" id="lv-cancel" class="iso-btn iso-btn--danger iso-btn--block iso-act">Cancel leave request</button>
      </div>
    ` : `
      <div class="iso-card stack">
        <div id="lv-err"></div>
        ${renderDatePicker({
          idPrefix: 'lv-date',
          label: 'Your last day in the mess',
          value: data.lastDay,
          help: `No meals or costs can be added after this date. Rules v${data.ruleVersion} apply.`,
          mode: 'future',
        })}
        <div class="list-group" id="lv-preview">
          <div class="iso-row iso-row--no-icon"><span>Current due / credit</span><strong class="t-amount num">${formatTaka(data.previewDuePaisa)}</strong></div>
          <div class="iso-row iso-row--no-icon"><span>Fixed bills (this month)</span><strong class="t-amount num">${formatTaka(data.previewFixedPaisa)}</strong></div>
          <div class="iso-row iso-row--no-icon"><span>Final bill deadline</span><strong class="t-amount num">${esc(data.finalBillDeadline)}</strong></div>
        </div>
        <p class="t-caption muted">While pending, you cannot join another mess or create a new one. Auto-releases after 72h if the manager does not respond.</p>
        <button type="button" id="lv-submit" class="iso-btn iso-btn--primary iso-btn--block iso-act">Send leave request</button>
      </div>
    `,
  });
  bindGlobalUiHelpers();

  if (ex) {
    document.getElementById('lv-cancel').onclick = async () => {
      await api('/api/mess/leave/cancel', { method: 'POST' });
      showToast('Leave request cancelled.');
      renderLeave();
    };
  } else {
    const cleanupPicker = bindDatePicker('lv-date');
    document.getElementById('lv-submit').onclick = async () => {
      try {
        const lastDay = getDatePickerValue('lv-date');
        await api('/api/mess/leave', { method: 'POST', body: { lastDay } });
        cleanupPicker();
        await refreshSession();
        showToast('Leave request sent. Manager notified.');
        renderLeave();
      } catch (err) {
        document.getElementById('lv-err').innerHTML = noticeBox('danger', err.message);
      }
    };
    return cleanupPicker;
  }
}

/* === /app/mess/requests (Manager Join Approvals) === */
export async function renderJoinRequests() {
  let data;
  try { data = await api('/api/app/mess/requests'); }
  catch (err) { return root().innerHTML = authLayout({ title: 'Join requests', backHref: '/app/more', body: noticeBox('danger', err.message) }); }

  root().innerHTML = authLayout({
    title: 'Join requests',
    subtitle: 'Server verifies the person is not in another active mess at approval time.',
    backHref: '/app/more',
    body: data.requests.length === 0
      ? `<div class="iso-card text-center" style="padding-block:var(--space-8);"><p class="t-body muted">No pending join requests right now.</p></div>`
      : `<div class="stack" id="jr-list">${data.requests.map((r) => `
          <div class="iso-card stack-sm" data-req="${esc(r.id)}">
            <div class="row-between">
              <div><strong class="t-title-md">${esc(r.full_name)}</strong><p class="t-caption muted">${esc(r.email)} · ${esc(r.phone || 'no phone')}</p></div>
              <span class="badge badge--warning">Pending</span>
            </div>
            <p class="t-caption secondary">Requested ${esc(formatDateTime(r.created_at))}</p>
            <div class="grid-two">
              <button type="button" class="iso-btn iso-btn--primary iso-act" data-act="approve" data-id="${esc(r.id)}">Approve</button>
              <button type="button" class="iso-btn iso-btn--danger iso-act" data-act="decline" data-id="${esc(r.id)}">Decline</button>
            </div>
          </div>
        `).join('')}</div>`,
  });
  bindGlobalUiHelpers();
  document.querySelectorAll('[data-act]').forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api(`/api/app/mess/requests/${btn.dataset.id}/decide`, { method: 'POST', body: { decision: btn.dataset.act, roomLabel: 'Room 2' } });
        showToast(btn.dataset.act === 'approve' ? 'Member approved!' : 'Request declined.');
        renderJoinRequests();
      } catch (err) {
        showToast(err.message);
      }
    };
  });
}

/* === /app/mess/leave-requests (Manager Leave Reviews) === */
export async function renderLeaveRequests() {
  let data;
  try { data = await api('/api/app/mess/leave-requests'); }
  catch (err) { return root().innerHTML = authLayout({ title: 'Leave requests', backHref: '/app/more', body: noticeBox('danger', err.message) }); }

  root().innerHTML = authLayout({
    title: 'Leave requests',
    subtitle: 'Adding an objection note informs the member but never blocks auto-release.',
    backHref: '/app/more',
    body: data.leaveRequests.length === 0
      ? `<div class="iso-card text-center" style="padding-block:var(--space-8);"><p class="t-body muted">No leave requests yet.</p></div>`
      : `<div class="stack">${data.leaveRequests.map((lr) => `
          <div class="iso-card stack-sm">
            <div class="row-between">
              <strong class="t-title-md">${esc(lr.full_name)}</strong>
              <span class="badge ${lr.status === 'pending' ? 'badge--warning' : 'badge--neutral'}">${esc(lr.status)}</span>
            </div>
            <p class="t-caption secondary">Last day: ${esc(lr.last_day)} · Est. due: <strong class="num">${formatTaka(lr.preview_due_paisa)}</strong></p>
            <p class="t-caption muted">Auto-release: ${esc(formatDateTime(lr.auto_release_at))} · Bill deadline: ${esc(lr.final_bill_deadline)}</p>
            ${lr.objection_note ? noticeBox('info', `Note: ${lr.objection_note}`) : ''}
            ${lr.status === 'pending' ? `
              <div class="grid-two">
                <button class="iso-btn iso-btn--primary iso-act" data-lr-ok="${esc(lr.id)}">Approve release</button>
                <button class="iso-btn iso-btn--secondary iso-act" data-lr-note="${esc(lr.id)}">Add note</button>
              </div>
            ` : ''}
          </div>
        `).join('')}</div>`,
  });
  bindGlobalUiHelpers();
  document.querySelectorAll('[data-lr-ok]').forEach((b) => b.onclick = async () => {
    await api(`/api/app/mess/leave-requests/${b.dataset.lrOk}/decide`, { method: 'POST', body: { action: 'approve' } });
    showToast('Leave approved & member released.');
    renderLeaveRequests();
  });
  document.querySelectorAll('[data-lr-note]').forEach((b) => b.onclick = async () => {
    const note = prompt('Write a note or objection (does not block release):');
    if (!note) return;
    await api(`/api/app/mess/leave-requests/${b.dataset.lrNote}/decide`, { method: 'POST', body: { action: 'note', objectionNote: note } });
    showToast('Note sent to member.');
    renderLeaveRequests();
  });
}

/* === /app/mess/transfer === */
export async function renderTransfer() {
  const data = await api('/api/app/mess/transfer');
  root().innerHTML = authLayout({
    title: 'Transfer manager',
    subtitle: 'Handover takes effect only when the chosen member accepts.',
    backHref: '/app/more',
    body: `
      ${data.pending ? `<div class="iso-card stack-sm">
        <span class="badge badge--warning">Pending acceptance</span>
        <p class="t-body">${esc(data.pending.from_name)} → <strong>${esc(data.pending.to_name)}</strong></p>
        ${data.role !== 'manager' ? `<div class="grid-two">
          <button id="tr-acc" class="iso-btn iso-btn--primary iso-act">Accept role</button>
          <button id="tr-dec" class="iso-btn iso-btn--danger iso-act">Decline</button>
        </div>` : ''}
      </div>` : ''}
      ${data.role === 'manager' ? `<div class="iso-card stack">
        <h2 class="t-title-md">Choose next manager</h2>
        <div class="list-group">
          ${data.candidates.map((c) => `<div class="iso-row iso-row--no-icon">
            <div><strong class="t-body">${esc(c.full_name)}</strong><p class="t-caption muted">${esc(c.room_label)}</p></div>
            <button class="iso-btn iso-btn--secondary iso-act" data-tr="${esc(c.user_id)}">Invite</button>
          </div>`).join('') || `<div class="iso-row iso-row--no-icon"><span class="muted">No other active members.</span></div>`}
        </div>
      </div>` : ''}
    `,
  });
  bindGlobalUiHelpers();
  document.querySelectorAll('[data-tr]').forEach((b) => b.onclick = async () => {
    await api('/api/app/mess/transfer', { method: 'POST', body: { toUserId: b.dataset.tr } });
    showToast('Transfer invitation sent.');
    renderTransfer();
  });
  const acc = document.getElementById('tr-acc');
  if (acc) acc.onclick = async () => {
    await api('/api/app/mess/transfer/respond', { method: 'POST', body: { decision: 'accept' } });
    await refreshSession();
    showToast('You are now the mess manager.');
    navigate('/app/more');
  };
  const dec = document.getElementById('tr-dec');
  if (dec) dec.onclick = async () => {
    await api('/api/app/mess/transfer/respond', { method: 'POST', body: { decision: 'decline' } });
    renderTransfer();
  };
}

/* === /app/mess/close === */
export function renderCloseMess() {
  root().innerHTML = authLayout({
    title: 'Close mess',
    subtitle: 'Allowed only when you are the sole remaining member. Historical records stay preserved.',
    backHref: '/app/more',
    body: `<div class="iso-card stack">
      <div id="cl-err"></div>
      ${noticeBox('danger', 'Closing the mess revokes all invite links and archives the mess as read-only.')}
      <form id="cl-form" class="stack">
        ${passwordField({ id: 'cl-pw', name: 'reauthPassword', label: 'Confirm your password' })}
        <button type="submit" class="iso-btn iso-btn--danger iso-btn--block iso-act">Close mess permanently</button>
      </form>
    </div>`,
  });
  bindGlobalUiHelpers();
  document.getElementById('cl-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/app/mess/close', { method: 'POST', body: { reauthPassword: document.getElementById('cl-pw').value } });
      await refreshSession();
      showToast('Mess closed.');
      navigate('/hub', { replace: true });
    } catch (err) {
      document.getElementById('cl-err').innerHTML = noticeBox('danger', err.message);
    }
  };
}

/* === /app/mess/rules === */
export async function renderRules() {
  const data = await api('/api/app/mess/rules');
  root().innerHTML = authLayout({
    title: `Mess rules · v${data.version}`,
    subtitle: `Effective from ${data.effectiveMonth}. Rule changes apply starting next month and never rewrite past bills.`,
    backHref: '/app/more',
    body: `
      <div class="list-group">
        ${data.rules.map((r) => `<div class="iso-row iso-row--no-icon">
          <div>
            <strong class="t-body">${esc(r.item_name)}</strong>
            <p class="t-caption muted">${esc(r.charge_type)} · split ${esc(r.split_method)} · join: ${esc(r.join_policy.replace('_', ' '))}</p>
          </div>
          <span class="badge badge--neutral">Leave: ${esc(r.leave_policy.replace('_', ' '))}</span>
        </div>`).join('')}
      </div>
      <div class="iso-card stack-sm">
        <div class="row-between"><span class="t-label secondary">Leave notice rule</span><span class="t-amount">${data.settings.noticeDaysBeforeLeave ? `${data.settings.noticeDaysBeforeLeave} days` : 'Off'}</span></div>
        <div class="row-between"><span class="t-label secondary">Seat overlap policy</span><span class="t-amount">${esc(data.settings.seatOverlapPolicy.replace(/_/g, ' '))}</span></div>
        <div class="row-between"><span class="t-label secondary">Daily meal cut-off</span><span class="t-amount">${esc(data.settings.mealCutoffTime)}</span></div>
      </div>
      <div class="iso-card stack-sm">
        <strong class="t-label">Consent log (${data.consents.length} members)</strong>
        <p class="t-caption muted">${data.consents.map((c) => esc(c.full_name)).join(', ') || 'None yet'}</p>
        ${!data.hasConsented ? `<button id="rl-consent" class="iso-btn iso-btn--primary iso-btn--block iso-act">I agree to rules v${data.version}</button>` : noticeBox('success', 'You have consented to this version.')}
      </div>
    `,
  });
  bindGlobalUiHelpers();
  const cBtn = document.getElementById('rl-consent');
  if (cBtn) cBtn.onclick = async () => {
    await api('/api/app/mess/rules/consent', { method: 'POST' });
    showToast('Consent recorded.');
    renderRules();
  };
}

/* === /app/mess/security (Step-up auth + audit log!) === */
export async function renderMessSecurity() {
  let data;
  try { data = await api('/api/app/mess/security'); }
  catch (err) { return root().innerHTML = authLayout({ title: 'Mess security', backHref: '/app/more', body: noticeBox('danger', err.message) }); }

  root().innerHTML = authLayout({
    title: 'Mess security',
    subtitle: 'Sensitive actions require password re-verification and are written to the audit log.',
    backHref: '/app/more',
    body: `
      <div class="iso-card stack">
        <h2 class="t-title-md">Rotate invite link or password</h2>
        <div id="ms-msg"></div>
        ${passwordField({ id: 'ms-reauth', name: 'reauthPassword', label: 'Your account password (step-up)' })}
        <button id="ms-rotate" class="iso-btn iso-btn--secondary iso-btn--block iso-act">Revoke old & generate new invite link</button>
        ${passwordField({ id: 'ms-newpw', name: 'newMessPassword', label: 'New mess join password (8+ mixed chars)', required: false, placeholder: 'e.g. Green@2026' })}
        <button id="ms-pw-btn" class="iso-btn iso-btn--primary iso-btn--block iso-act">Change mess password</button>
      </div>
      <div class="iso-card stack-sm">
        <h2 class="t-title-md">Members</h2>
        <div class="list-group">
          ${data.members.map((m) => `<div class="iso-row iso-row--no-icon">
            <div><strong class="t-body">${esc(m.full_name)}</strong><p class="t-caption muted">${esc(m.role)} · ${esc(m.room_label)}</p></div>
            ${m.role !== 'manager' ? `<button class="iso-btn iso-btn--danger iso-act" data-rm="${esc(m.user_id)}">Remove</button>` : `<span class="badge badge--info">Manager</span>`}
          </div>`).join('')}
        </div>
      </div>
      <div class="iso-card stack-sm">
        <h2 class="t-title-md">Audit log</h2>
        ${data.audits.map((a) => `<div class="row-between" style="border-top:var(--line-divider);padding-top:var(--space-2);">
          <span class="t-caption">${esc(a.action)}</span>
          <span class="t-caption muted">${esc(formatDateTime(a.created_at))}</span>
        </div>`).join('') || `<p class="t-caption muted">No audit entries yet.</p>`}
      </div>
    `,
  });
  bindGlobalUiHelpers();
  const msg = document.getElementById('ms-msg');
  const getReauth = () => document.getElementById('ms-reauth').value;

  document.getElementById('ms-rotate').onclick = async () => {
    try {
      const r = await api('/api/app/mess/security/invite-rotate', { method: 'POST', body: { reauthPassword: getReauth() } });
      msg.innerHTML = noticeBox('success', `New invite: ${location.origin}${r.inviteLink}`);
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };
  document.getElementById('ms-pw-btn').onclick = async () => {
    try {
      const r = await api('/api/app/mess/security/password', { method: 'POST', body: { reauthPassword: getReauth(), newMessPassword: document.getElementById('ms-newpw').value } });
      msg.innerHTML = noticeBox('success', r.message);
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  };
  document.querySelectorAll('[data-rm]').forEach((b) => b.onclick = async () => {
    if (!confirm('Remove this member? Their access ends immediately, but ledger records remain.')) return;
    try {
      await api('/api/app/mess/security/remove-member', { method: 'POST', body: { reauthPassword: getReauth(), userId: b.dataset.rm } });
      showToast('Member removed.');
      renderMessSecurity();
    } catch (err) { msg.innerHTML = noticeBox('danger', err.message); }
  });
}
