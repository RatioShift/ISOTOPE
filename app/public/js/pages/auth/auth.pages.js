/* Auth & Onboarding pages (Page tree sections 0 & 1) */
import { api, state, refreshSession } from '../../core/api.js';
import {
  signInWithGooglePopup, fetchUserFromFirestore, syncUserToFirestore,
  signUpWithFirebaseEmail, signInWithFirebaseEmail, resendFirebaseVerificationEmail,
  reloadAndGetFirebaseIdToken, sendFirebasePasswordReset,
  verifyFirebaseResetCode, confirmFirebaseResetPassword, applyFirebaseEmailActionCode,
} from '../../core/firebase.js';
import { navigate } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { esc, formatCountdown, validateClientFields } from '../../ui/format.js';
import {
  authLayout, isotopeHeroAuthLayout, googleLogoSvg, splitPasswordField,
  passwordField, noticeBox, bindGlobalUiHelpers, showToast,
} from '../../ui/components.js';
import { t } from '../../ui/i18n.js';

const root = () => document.getElementById('root');

/* DRY reusable OTP countdown & resend cooldown controller */
function startOtpCountdown({ expiryEl, resendBtn, expiresAt, resendSec }) {
  let expiresMs = expiresAt ? new Date(expiresAt).getTime() : Date.now() + 3 * 60 * 1000;
  let resendLeft = resendSec || 0;
  const tick = () => {
    const remaining = expiresMs - Date.now();
    if (remaining > 0) {
      expiryEl.textContent = formatCountdown(remaining);
      expiryEl.classList.toggle('is-urgent', remaining <= 30000);
    } else {
      expiryEl.textContent = '00:00';
      expiryEl.classList.add('is-urgent');
    }
    if (resendLeft > 0) {
      resendBtn.disabled = true;
      resendBtn.textContent = `${t('resend_code')} (${resendLeft}s)`;
      resendLeft -= 1;
    } else {
      resendBtn.disabled = false;
      resendBtn.textContent = t('resend_code');
    }
  };
  tick();
  const timer = setInterval(tick, 1000);
  return {
    reset(newExpiresAt, newResendSec) {
      expiresMs = new Date(newExpiresAt).getTime();
      resendLeft = newResendSec || 60;
      tick();
    },
    stop() { clearInterval(timer); },
  };
}

const TERMS_FOOTER = `By continuing, you agree to Isotope's <a href="/terms" data-link>Terms</a> and <a href="/privacy" data-link>Privacy Policy</a>.`;

/* === /login === */
export function renderLogin() {
  state.signupDraft = null;
  state._keepSignupDraft = false;
  root().innerHTML = isotopeHeroAuthLayout({
    title: t('welcome_back'),
    subtitle: t('login_sub'),
    body: `
      <div class="stack-sm">
        <button type="button" id="btn-google" class="iso-btn iso-btn--google iso-btn--block iso-act">
          ${googleLogoSvg()}<span>${t('sign_in_google')}</span>
        </button>
      </div>
      <div class="auth-or">${t('or')}</div>
      <div id="login-err"></div>
      <form id="login-form" class="stack-sm" novalidate style="gap:var(--space-3);">
        <div class="field-group">
          <label for="login-id" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${t('email_or_phone')}</label>
          <input class="iso-field" id="login-id" name="identifier" type="text" autocomplete="username" placeholder="${t('email_or_phone')}" required>
        </div>
        ${splitPasswordField({ id: 'login-pw', name: 'password', label: t('password'), placeholder: t('password'), autocomplete: 'current-password' })}
        <button type="submit" class="iso-btn iso-btn--primary iso-btn--block auth-cta iso-act" style="margin-top:var(--space-2);">${t('sign_in')}</button>
      </form>
      <div class="auth-links">
        <p><a href="/forgot-password" data-link>${t('request_new_pw')}</a></p>
        <p>${t('new_here')} <a href="/signup" data-link>${t('create_account_link')}</a></p>
      </div>
    `,
    afterCard: state.features?.demoMode ? `
      <details class="demo-drawer">
        <summary><span>Demo accounts (quick fill)</span>${icon('chevron-right', 'icon-xs')}</summary>
        <div class="demo-drawer__body row-wrap">
          <button type="button" class="iso-chip iso-act" data-demo="you@isotope.local|my mess password 2026">Member (You)</button>
          <button type="button" class="iso-chip iso-act" data-demo="sajid@isotope.local|green house manager 2026">Manager (Sajid)</button>
          <button type="button" class="iso-chip iso-act" data-demo="new@isotope.local|new member account 2026">No mess (Hub)</button>
        </div>
      </details>
    ` : '',
  });
  bindGlobalUiHelpers();

  const errBox = document.getElementById('login-err');
  if (state.features?.demoMode) {
    document.querySelectorAll('[data-demo]').forEach((btn) => {
      btn.onclick = () => {
        const [id, pw] = btn.dataset.demo.split('|');
        document.getElementById('login-id').value = id;
        document.getElementById('login-pw').value = pw;
        errBox.innerHTML = '';
      };
    });
  }

  document.getElementById('login-form').onsubmit = async (e) => {
    e.preventDefault();
    errBox.innerHTML = '';
    const identifier = document.getElementById('login-id').value.trim();
    const password = document.getElementById('login-pw').value;
    try {
      let res;
      if (state.features?.emailProvider === 'firebase' && identifier.includes('@')) {
        try {
          const fb = await signInWithFirebaseEmail(identifier, password);
          const profileSnapshot = await fetchUserFromFirestore(fb.uid);
          res = await api('/api/auth/firebase-login', {
            method: 'POST',
            body: { idToken: fb.idToken, password, profileSnapshot },
          });
        } catch (fbErr) {
          const code = fbErr?.code || '';
          if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
            throw new Error('Email/phone or password is incorrect.');
          }
          // Fallback to server login for legacy non-Firebase accounts
          res = await api('/api/auth/login', { method: 'POST', body: { identifier, password } });
        }
      } else {
        res = await api('/api/auth/login', { method: 'POST', body: { identifier, password } });
      }
      state.user = res.user; state.csrfToken = res.csrfToken; state.membership = res.membership;
      navigate(res.nextRoute, { replace: true });
    } catch (err) {
      // UX rule: never wipe entered fields on error
      errBox.innerHTML = noticeBox('danger', err.message);
    }
  };

  document.getElementById('btn-google').onclick = async () => {
    errBox.innerHTML = '';
    try {
      let res;
      if (state.features?.realGoogleAuth) {
        const g = await signInWithGooglePopup();
        const profileSnapshot = await fetchUserFromFirestore(g.uid);
        res = await api('/api/auth/google', { method: 'POST', body: { idToken: g.idToken, profileSnapshot } });
        syncUserToFirestore(res.user);
      } else {
        const email = prompt('Demo Google account email (use a new email to see /complete-profile):', 'google.new@isotope.local');
        if (!email) return;
        res = await api('/api/auth/google', { method: 'POST', body: { email, fullName: email.split('@')[0].replace(/[._]/g, ' ') } });
      }
      state.user = res.user; state.csrfToken = res.csrfToken; state.membership = res.membership;
      navigate(res.nextRoute, { replace: true });
    } catch (err) {
      errBox.innerHTML = noticeBox('danger', err.message || 'Google sign-in failed.');
    }
  };
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function authStepBar(activeStep = 1) {
  const step = (n, label) => {
    const cls = n < activeStep ? 'is-done' : n === activeStep ? 'is-active' : '';
    const dot = n < activeStep ? icon('check', 'icon-xs') : n;
    return `<span class="auth-step ${cls}"><span class="auth-step__dot">${dot}</span><span>${label}</span></span>`;
  };
  return `<div class="auth-steps" aria-label="Signup progress">
    ${step(1, t('step_account'))}
    <span class="auth-step__line ${activeStep > 1 ? 'is-done' : ''}" aria-hidden="true"></span>
    ${step(2, t('step_verify'))}
  </div>`;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildDobPicker(selectedDob = '') {
  const [sy = '', sm = '', sd = ''] = (selectedDob || '').split('-');
  const mIdx = Number(sm) - 1;
  const monthBadge = (mIdx >= 0 && mIdx < 12) ? MONTHS_SHORT[mIdx] : '';
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 90 }, (_, i) => currentYear - 5 - i);
  const days = Array.from({ length: 31 }, (_, i) => i + 1);

  return `<div class="field-group">
    <label class="field-label" for="su-dob-day" style="padding-left:2px;">Date of birth</label>
    <div class="dob-composite" id="dob-composite">
      <div class="dob-field-wrap">
        <input class="iso-field text-center num" id="su-dob-day" type="text" inputmode="numeric" maxlength="2" placeholder="DD" value="${esc(sd)}" autocomplete="off" aria-label="Day" required>
        <div class="dob-popover" id="dob-pop-d" hidden role="listbox" aria-label="Day list">
          ${days.map((d) => `<button type="button" class="dob-pop-item num" data-val="${String(d).padStart(2, '0')}" aria-selected="${Number(sd) === d}">${String(d).padStart(2, '0')}</button>`).join('')}
        </div>
      </div>
      <div class="dob-field-wrap">
        <div class="dob-mm-wrap">
          <input class="iso-field num" id="su-dob-month" type="text" inputmode="numeric" maxlength="2" placeholder="MM" value="${esc(sm)}" autocomplete="off" aria-label="Month (1–12)" required>
          <span class="dob-mm-badge" id="su-dob-mbadge" ${monthBadge ? '' : 'hidden'}>${esc(monthBadge)}</span>
        </div>
        <div class="dob-popover dob-popover--wide" id="dob-pop-m" hidden role="listbox" aria-label="Month list">
          ${MONTHS.map((m, idx) => `<button type="button" class="dob-pop-item" data-val="${String(idx + 1).padStart(2, '0')}" aria-selected="${Number(sm) === idx + 1}">${String(idx + 1).padStart(2, '0')} · ${m}</button>`).join('')}
        </div>
      </div>
      <div class="dob-field-wrap">
        <input class="iso-field text-center num" id="su-dob-year" type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" value="${esc(sy)}" autocomplete="off" aria-label="Year" required>
        <div class="dob-popover" id="dob-pop-y" hidden role="listbox" aria-label="Year list">
          ${years.map((y) => `<button type="button" class="dob-pop-item num" data-val="${y}" aria-selected="${Number(sy) === y}">${y}</button>`).join('')}
        </div>
      </div>
    </div>
    <span class="field-help">Type DD / MM (e.g. 4 → April) / YYYY, or scroll above.</span>
  </div>`;
}

function bindDobPicker() {
  const wrap = document.getElementById('dob-composite');
  const dayEl = document.getElementById('su-dob-day');
  const monEl = document.getElementById('su-dob-month');
  const yrEl = document.getElementById('su-dob-year');
  const badgeEl = document.getElementById('su-dob-mbadge');
  const popD = document.getElementById('dob-pop-d');
  const popM = document.getElementById('dob-pop-m');
  const popY = document.getElementById('dob-pop-y');
  const allPops = [popD, popM, popY];

  const closeAll = () => allPops.forEach((p) => { p.hidden = true; });
  const showPop = (pop) => {
    allPops.forEach((p) => { p.hidden = p !== pop; });
  };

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

  // Focus opens floating popover above that specific box
  dayEl.onfocus = () => {
    showPop(popD);
    if (dayEl.value) scrollToMatch(popD, dayEl.value.padStart(2, '0'));
  };
  monEl.onfocus = () => {
    showPop(popM);
    if (monEl.value) scrollToMatch(popM, monEl.value.padStart(2, '0'));
  };
  yrEl.onfocus = () => {
    showPop(popY);
    if (yrEl.value.length === 4) scrollToMatch(popY, yrEl.value);
  };

  // Typing auto-scrolls the floating list immediately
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

  // Clicking an option inside any floating popover fills & advances cleanly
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

  // Close popovers when clicking outside the composite DOB widget
  const onDocClick = (e) => {
    if (!wrap || !wrap.contains(e.target)) closeAll();
  };
  document.addEventListener('pointerdown', onDocClick);

  return () => document.removeEventListener('pointerdown', onDocClick);
}

/* === /signup === */
export function renderSignup() {
  // Only preserve draft when returning intentionally from /verify-email ("Change email")
  const draft = state._keepSignupDraft ? (state.signupDraft || {}) : {};
  state._keepSignupDraft = false;
  if (!Object.keys(draft).length) state.signupDraft = null;

  root().innerHTML = isotopeHeroAuthLayout({
    title: t('create_account_title'),
    subtitle: t('create_account_sub'),
    backHref: '/login',
    body: `
      ${authStepBar(1)}
      <div id="signup-err"></div>
      <form id="signup-form" class="stack-sm" novalidate style="gap:var(--space-3);">
        <div class="grid-two" style="gap:var(--space-2);">
          <div class="field-group">
            <label for="su-name" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${t('full_name')}</label>
            <input class="iso-field" id="su-name" name="fullName" type="text" autocomplete="name" placeholder="${t('full_name')}" value="${esc(draft.fullName || '')}" required>
          </div>
          <div class="field-group">
            <label for="su-phone" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${t('mobile')}</label>
            <input class="iso-field" id="su-phone" name="phone" type="tel" inputmode="tel" placeholder="${t('mobile')}" value="${esc(draft.phone || '')}" required>
          </div>
        </div>
        <div class="field-group">
          <label for="su-email" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${t('email')}</label>
          <input class="iso-field" id="su-email" name="email" type="email" autocomplete="email" placeholder="${t('email')}" value="${esc(draft.email || '')}" required>
        </div>
        ${splitPasswordField({
          id: 'su-pw',
          name: 'password',
          label: t('password'),
          autocomplete: 'new-password',
          placeholder: t('pw_placeholder'),
        })}
        ${buildDobPicker(draft.dateOfBirth || '')}
        <div class="terms-row">
          <input type="checkbox" id="su-terms" ${draft.acceptedTerms ? 'checked' : ''} required aria-label="${t('agree_prefix')}">
          <span class="t-caption secondary">${t('agree_prefix')} <a href="/terms" data-link style="text-decoration:underline;">${t('terms')}</a> ${t('and')} <a href="/privacy" data-link style="text-decoration:underline;">${t('privacy')}</a>.</span>
        </div>
        <button type="submit" class="iso-btn iso-btn--primary iso-btn--block auth-cta iso-act">${t('create_account_btn')}</button>
      </form>
      <div class="auth-links">
        <p>${t('have_account')} <a href="/login" data-link>${t('log_in_here')}</a></p>
      </div>
    `,
  });
  bindGlobalUiHelpers();
  const cleanupDob = bindDobPicker();

  const errBox = document.getElementById('signup-err');
  document.getElementById('signup-form').onsubmit = async (e) => {
    e.preventDefault();
    errBox.innerHTML = '';
    const d = document.getElementById('su-dob-day').value.trim().padStart(2, '0');
    const m = document.getElementById('su-dob-month').value.trim().padStart(2, '0');
    const y = document.getElementById('su-dob-year').value.trim();
    const dateOfBirth = (y.length === 4 && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31)
      ? `${y}-${m}-${d}` : '';
    const body = {
      fullName: document.getElementById('su-name').value.trim(),
      phone: document.getElementById('su-phone').value.trim(),
      email: document.getElementById('su-email').value.trim(),
      password: document.getElementById('su-pw').value,
      dateOfBirth,
      acceptedTerms: document.getElementById('su-terms').checked,
    };
    state.signupDraft = {
      fullName: body.fullName,
      phone: body.phone,
      email: body.email,
      dateOfBirth: body.dateOfBirth,
      acceptedTerms: body.acceptedTerms,
    };
    const clientErr = validateClientFields({
      fullName: body.fullName,
      phone: body.phone,
      email: body.email,
      dateOfBirth: body.dateOfBirth,
    });
    if (clientErr) {
      errBox.innerHTML = noticeBox('danger', clientErr);
      return;
    }
    try {
      let res;
      if (state.features?.emailProvider === 'firebase') {
        const fb = await signUpWithFirebaseEmail(body.email, body.password, body.fullName);
        res = await api('/api/auth/firebase-email-sync', {
          method: 'POST',
          body: { ...body, idToken: fb.idToken },
        });
        syncUserToFirestore(res.user);
        showToast('Verification link sent to your email.');
      } else {
        res = await api('/api/auth/signup', { method: 'POST', body });
        showToast('Verification link sent to your email.');
      }
      state.user = res.user; state.csrfToken = res.csrfToken;
      navigate('/verify-email', { replace: true });
    } catch (err) {
      errBox.innerHTML = noticeBox('danger', err.message);
    }
  };
  return cleanupDob;
}

/* === /verify-email (Unified link-based verification with Orbit Loader auto-polling) === */
export async function renderVerifyEmail({ query = {} } = {}) {
  // Handle Firebase email verification link directly inside Isotope: /verify-email?mode=verifyEmail&oobCode=...
  if (query.oobCode) {
    root().innerHTML = isotopeHeroAuthLayout({
      title: t('verify_email_title'),
      subtitle: state.user?.email || '',
      backHref: '/login',
      body: `
        ${authStepBar(2)}
        <div class="iso-card stack-sm text-center" style="justify-items:center;padding-block:var(--space-6);background:var(--bg-surface);">
          <span class="cg iso-orbit" style="transform:scale(1.5);margin-bottom:var(--space-2);color:var(--brand-primary);" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <strong class="t-title-md">Verifying your email…</strong>
        </div>
        <div id="ve-msg"></div>
      `,
    });
    bindGlobalUiHelpers();
    try {
      await applyFirebaseEmailActionCode(query.oobCode);
      if (state.user) {
        const { idToken } = await reloadAndGetFirebaseIdToken().catch(() => ({ idToken: null }));
        if (idToken) {
          const res = await api('/api/auth/firebase-verify-check', { method: 'POST', body: { idToken } });
          state.user = res.user; state.csrfToken = res.csrfToken; state.signupDraft = null; state._keepSignupDraft = false;
          showToast('Email verified!');
          return navigate(res.nextRoute || '/hub', { replace: true });
        }
      }
      showToast('Email verified! Please sign in.');
      return navigate('/login', { replace: true });
    } catch (err) {
      const msgBox = document.getElementById('ve-msg');
      if (msgBox) msgBox.innerHTML = noticeBox('danger', err.message || 'Verification link is invalid or expired.');
    }
    return;
  }

  // Handle direct link click: /verify-email?token=...&email=...
  if (query.token && (query.email || state.user?.email)) {
    root().innerHTML = isotopeHeroAuthLayout({
      title: t('verify_email_title'),
      subtitle: query.email || state.user?.email || '',
      backHref: '/login',
      body: `
        ${authStepBar(2)}
        <div class="iso-card stack-sm text-center" style="justify-items:center;padding-block:var(--space-6);background:var(--bg-surface);">
          <span class="cg iso-orbit" style="transform:scale(1.5);margin-bottom:var(--space-2);color:var(--brand-primary);" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <strong class="t-title-md">Verifying your email…</strong>
        </div>
        <div id="ve-msg"></div>
      `,
    });
    bindGlobalUiHelpers();
    try {
      const res = await api('/api/auth/verify-email', {
        method: 'POST',
        body: { token: query.token, email: query.email || state.user?.email },
      });
      if (res.user) {
        state.user = res.user;
        state.csrfToken = res.csrfToken;
        state.signupDraft = null;
        state._keepSignupDraft = false;
      }
      showToast('Email verified!');
      navigate(res.nextRoute || '/hub', { replace: true });
    } catch (err) {
      const msgBox = document.getElementById('ve-msg');
      if (msgBox) {
        msgBox.innerHTML = noticeBox('danger', err.message);
      }
    }
    return;
  }

  if (!state.user) return navigate('/login', { replace: true });

  const isFirebase = state.features?.emailProvider === 'firebase';
  root().innerHTML = isotopeHeroAuthLayout({
    title: t('verify_email_title'),
    subtitle: state.user.email,
    backHref: '/signup',
    body: `
      ${authStepBar(2)}
      <div class="iso-card stack-sm text-center" style="justify-items:center;padding-block:var(--space-6);background:var(--bg-surface);">
        <span class="cg iso-orbit" style="transform:scale(1.5);margin-bottom:var(--space-2);color:var(--brand-primary);" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <strong class="t-title-md">Waiting for verification</strong>
        <p class="t-caption secondary" style="max-width:20rem;">${t('verify_email_help')} This page continues automatically once verified.</p>
      </div>
      <div id="ve-msg"></div>
      <div class="row-between">
        <button type="button" id="ve-resend" class="iso-btn iso-btn--secondary iso-btn--pill iso-act" style="min-height:2.75rem;">${t('resend_code')}</button>
        <button type="button" id="ve-change-email" class="iso-btn iso-btn--quiet iso-act">${t('change_email')}</button>
      </div>
      <div class="auth-links">
        <p><button type="button" id="ve-back-signup" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;">${t('back_to_signup')}</button></p>
      </div>
    `,
  });
  bindGlobalUiHelpers();

  const msgBox = document.getElementById('ve-msg');
  const resendBtn = document.getElementById('ve-resend');
  let checking = false;
  let done = false;

  const checkNow = async () => {
    if (checking || done) return;
    checking = true;
    try {
      if (isFirebase) {
        const { idToken, emailVerified } = await reloadAndGetFirebaseIdToken();
        if (emailVerified) {
          done = true;
          const res = await api('/api/auth/firebase-verify-check', { method: 'POST', body: { idToken } });
          state.user = res.user; state.csrfToken = res.csrfToken; state.signupDraft = null; state._keepSignupDraft = false;
          showToast('Email verified!');
          navigate(res.nextRoute, { replace: true });
        }
      } else {
        const me = await api('/api/auth/me');
        if (me.authenticated && me.user?.emailVerified) {
          done = true;
          state.user = me.user; state.csrfToken = me.csrfToken; state.signupDraft = null; state._keepSignupDraft = false;
          showToast('Email verified!');
          navigate(me.nextRoute || '/hub', { replace: true });
        }
      }
    } catch {
      // Silent retry on next tick
    } finally {
      checking = false;
    }
  };

  const pollTimer = setInterval(checkNow, 3000);
  const onFocus = () => checkNow();
  const onVis = () => { if (document.visibilityState === 'visible') checkNow(); };
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVis);

  let cooldownTimer;
  const startCooldown = (sec = 60) => {
    let left = sec;
    resendBtn.disabled = true;
    clearInterval(cooldownTimer);
    resendBtn.textContent = `${t('resend_code')} (${left}s)`;
    cooldownTimer = setInterval(() => {
      left -= 1;
      if (left > 0) resendBtn.textContent = `${t('resend_code')} (${left}s)`;
      else { clearInterval(cooldownTimer); resendBtn.disabled = false; resendBtn.textContent = t('resend_code'); }
    }, 1000);
  };

  resendBtn.onclick = async () => {
    msgBox.innerHTML = '';
    try {
      if (isFirebase) {
        await resendFirebaseVerificationEmail();
        startCooldown(60);
      } else {
        const res = await api('/api/auth/verify-email/resend', { method: 'POST' });
        startCooldown(res.resendAfterSec || 60);
      }
      msgBox.innerHTML = noticeBox('success', 'Verification link resent. Check your inbox or spam.');
    } catch (err) {
      msgBox.innerHTML = noticeBox('warning', err.message);
    }
  };

  const goBackWithDraft = () => {
    state.signupDraft = {
      ...(state.signupDraft || {}),
      fullName: state.user?.fullName || state.signupDraft?.fullName || '',
      phone: state.user?.phone || state.signupDraft?.phone || '',
      email: state.user?.email || state.signupDraft?.email || '',
      dateOfBirth: state.user?.dateOfBirth || state.signupDraft?.dateOfBirth || '',
      acceptedTerms: true,
    };
    state._keepSignupDraft = true;
    navigate('/signup');
  };
  document.getElementById('ve-change-email').onclick = goBackWithDraft;
  document.getElementById('ve-back-signup').onclick = goBackWithDraft;

  return () => {
    clearInterval(pollTimer);
    clearInterval(cooldownTimer);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVis);
  };
}

/* === /complete-profile (Google signup — uses exact same Isotope Hero + custom DOB picker) === */
export function renderCompleteProfile() {
  if (!state.user) return navigate('/login', { replace: true });
  root().innerHTML = isotopeHeroAuthLayout({
    title: t('complete_profile_title'),
    subtitle: t('complete_profile_sub'),
    body: `
      <div id="cp-err"></div>
      <form id="cp-form" class="stack-sm" novalidate style="gap:var(--space-3);">
        <div class="field-group">
          <label class="field-label" for="cp-name">${t('full_name')}</label>
          <input class="iso-field" id="cp-name" value="${esc(state.user.fullName)}" required>
        </div>
        <div class="field-group">
          <label class="field-label" for="cp-phone">${t('mobile')}</label>
          <input class="iso-field" id="cp-phone" type="tel" inputmode="tel" value="${esc(state.user.phone || '')}" placeholder="01711-223344" required>
        </div>
        ${buildDobPicker(state.user.dateOfBirth || '')}
        <button type="submit" class="iso-btn iso-btn--primary iso-btn--block auth-cta iso-act" style="margin-top:var(--space-1);">${t('save_continue')}</button>
      </form>
    `,
  });
  bindGlobalUiHelpers();
  const cleanupDob = bindDobPicker();

  document.getElementById('cp-form').onsubmit = async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('cp-err');
    errBox.innerHTML = '';
    const d = document.getElementById('su-dob-day').value.trim().padStart(2, '0');
    const m = document.getElementById('su-dob-month').value.trim().padStart(2, '0');
    const y = document.getElementById('su-dob-year').value.trim();
    const dateOfBirth = (y.length === 4 && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31)
      ? `${y}-${m}-${d}` : '';
    const payload = {
      fullName: document.getElementById('cp-name').value.trim(),
      phone: document.getElementById('cp-phone').value.trim(),
      dateOfBirth,
    };
    const clientErr = validateClientFields(payload);
    if (clientErr) {
      errBox.innerHTML = noticeBox('danger', clientErr);
      return;
    }
    try {
      const res = await api('/api/auth/complete-profile', { method: 'POST', body: payload });
      state.user = res.user;
      syncUserToFirestore(res.user);
      navigate(res.nextRoute, { replace: true });
    } catch (err) {
      errBox.innerHTML = noticeBox('danger', err.message);
    }
  };
  return cleanupDob;
}

/* === /guardian-consent (Under-18, PDPA 2026) === */
export async function renderGuardianConsent({ query }) {
  // Handle direct consent confirmation link opened by guardian
  if (query.token && query.email) {
    root().innerHTML = authLayout({
      title: 'Guardian Consent',
      subtitle: 'Bangladesh Personal Data Protection Act 2026',
      body: `<div class="iso-card stack">
        <div id="gc-msg"></div>
        <p class="t-body">Confirm that you are the parent or legal guardian and approve account access for Isotope shared-mess accounting.</p>
        <button id="gc-approve" class="iso-btn iso-btn--primary iso-btn--block iso-act">Approve consent</button>
      </div>`,
    });
    bindGlobalUiHelpers();
    document.getElementById('gc-approve').onclick = async () => {
      try {
        const res = await api('/api/auth/guardian-consent/confirm', { method: 'POST', body: { email: query.email, token: query.token } });
        if (state.user) state.user.guardianConsentStatus = 'approved';
        showToast('Guardian consent approved!');
        navigate(res.nextRoute || '/login', { replace: true });
      } catch (err) {
        document.getElementById('gc-msg').innerHTML = noticeBox('danger', err.message);
      }
    };
    return;
  }

  root().innerHTML = authLayout({
    title: 'Guardian consent needed',
    subtitle: 'Because you are under 18, a parent or guardian must approve your account before you can continue.',
    body: `
      <div class="iso-card auth-card">
        <div id="gc-err"></div>
        <form id="gc-form" class="stack">
          <div class="field-group">
            <label class="field-label" for="gc-email">Parent or guardian email</label>
            <input class="iso-field" id="gc-email" type="email" value="${esc(state.user?.guardianEmail || '')}" placeholder="guardian@example.com" required>
            <span class="field-help">We will send a consent link valid for 24 hours. (Preview it in Dev Email Outbox.)</span>
          </div>
          <button type="submit" class="iso-btn iso-btn--primary iso-btn--block iso-act">Send consent link</button>
        </form>
        <button id="gc-refresh" type="button" class="iso-btn iso-btn--secondary iso-btn--block iso-act">I got approved — check status</button>
      </div>
    `,
  });
  bindGlobalUiHelpers();
  document.getElementById('gc-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/auth/guardian-consent/send', { method: 'POST', body: { guardianEmail: document.getElementById('gc-email').value.trim() } });
      document.getElementById('gc-err').innerHTML = noticeBox('success', `Consent link sent to ${res.guardianEmail}. Open Dev Email Outbox to click it.`);
    } catch (err) {
      document.getElementById('gc-err').innerHTML = noticeBox('danger', err.message);
    }
  };
  document.getElementById('gc-refresh').onclick = async () => {
    const me = await refreshSession();
    if (me.nextRoute && me.nextRoute !== '/guardian-consent') navigate(me.nextRoute, { replace: true });
    else document.getElementById('gc-err').innerHTML = noticeBox('info', 'Still waiting for guardian approval.');
  };
}

/* === /forgot-password (Check email existence first — NO "Try another way" here) === */
export function renderForgotPassword() {
  root().innerHTML = isotopeHeroAuthLayout({
    title: t('reset_pw_title'),
    subtitle: t('reset_pw_sub'),
    backHref: '/login',
    body: `
      <div id="fp-msg"></div>
      <form id="fp-form" class="stack-sm" style="gap:var(--space-3);">
        <div class="field-group">
          <label for="fp-email" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${t('email_address')}</label>
          <input class="iso-field" id="fp-email" type="email" autocomplete="email" required placeholder="${t('email_address')}">
        </div>
        <button type="submit" class="iso-btn iso-btn--primary iso-btn--block auth-cta iso-act" id="fp-submit">${t('check_btn')}</button>
      </form>
      <div class="auth-links">
        <p><a href="/login" data-link>${t('back_to_signin')}</a></p>
      </div>
    `,
  });
  bindGlobalUiHelpers();
  const msgBox = document.getElementById('fp-msg');

  document.getElementById('fp-form').onsubmit = async (e) => {
    e.preventDefault();
    msgBox.innerHTML = '';
    const email = document.getElementById('fp-email').value.trim();

    if (state.features?.emailProvider === 'firebase') {
      try {
        // First check whether this email exists in our app database
        const info = await api('/api/auth/forgot-password', { method: 'POST', body: { email, skipSend: true } }).catch(() => null);
        if (info && info.exists === false) {
          msgBox.innerHTML = `<div class="notice notice--warning" role="alert">
            ${icon('circle-alert', 'icon-sm')}
            <span>${t('no_account_found')} <a href="/signup" data-link style="text-decoration:underline;font-weight:600;color:inherit;">${t('sign_up_instead')}</a></span>
          </div>`;
          return;
        }
        await sendFirebasePasswordReset(email);
        state.pendingResetEmail = email;
        state.pendingResetMethods = info?.methods || { passkey: false, totp: false };
        msgBox.innerHTML = noticeBox('success', `Password reset link sent to ${email}. Open the link in your inbox (or spam) to set a new password.`);
      } catch (err) {
        msgBox.innerHTML = noticeBox('danger', err.message || 'Could not send reset link.');
      }
      return;
    }

    try {
      const res = await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      state.pendingResetEmail = res.email || email;
      state.pendingResetToken = '';
      state.pendingResetExpiresAt = res.expiresAt;
      state.pendingResetResendSec = res.resendAfterSec || 60;
      state.pendingResetMethods = res.methods || { passkey: false, totp: false };
      navigate('/reset-password');
    } catch (err) {
      if (err.code === 'ACCOUNT_NOT_FOUND') {
        msgBox.innerHTML = `<div class="notice notice--warning" role="alert">
          ${icon('circle-alert', 'icon-sm')}
          <span>${t('no_account_found')} <a href="/signup" data-link style="text-decoration:underline;font-weight:600;color:inherit;">${t('sign_up_instead')}</a></span>
        </div>`;
      } else {
        msgBox.innerHTML = noticeBox('danger', err.message);
      }
    }
  };
}

/* === /reset-password (Link-based verification + conditional Try another way -> New + Repeat Password) === */
export async function renderResetPassword({ query = {} } = {}) {
  // Handle Firebase password reset link directly inside Isotope: /reset-password?mode=resetPassword&oobCode=...
  if (query.oobCode) {
    root().innerHTML = isotopeHeroAuthLayout({
      title: t('verify_reset_title'),
      subtitle: '',
      backHref: '/forgot-password',
      body: `
        <div class="iso-card stack-sm text-center" style="justify-items:center;padding-block:var(--space-6);background:var(--bg-surface);">
          <span class="cg iso-orbit" style="transform:scale(1.5);margin-bottom:var(--space-2);color:var(--brand-primary);" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <strong class="t-title-md">Verifying reset link…</strong>
        </div>
        <div id="rp-err"></div>
      `,
    });
    bindGlobalUiHelpers();
    try {
      const fbEmail = await verifyFirebaseResetCode(query.oobCode);
      state.pendingResetEmail = fbEmail;
      root().innerHTML = isotopeHeroAuthLayout({
        title: t('new_pw_title'),
        subtitle: fbEmail,
        backHref: '/forgot-password',
        body: `
          <div id="rp-pw-err"></div>
          <form id="rp-fb-pw-form" class="stack-sm" style="gap:var(--space-3);">
            ${splitPasswordField({
              id: 'rp-fb-pw',
              name: 'newPassword',
              label: t('new_pw_title'),
              placeholder: t('new_pw_ph'),
              autocomplete: 'new-password',
            })}
            ${splitPasswordField({
              id: 'rp-fb-pw2',
              name: 'repeatPassword',
              label: t('repeat_pw_ph'),
              placeholder: t('repeat_pw_ph'),
              autocomplete: 'new-password',
            })}
            <button type="submit" class="iso-btn iso-btn--primary iso-btn--block auth-cta iso-act">${t('save_new_pw')}</button>
          </form>
        `,
      });
      bindGlobalUiHelpers();
      document.getElementById('rp-fb-pw-form').onsubmit = async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('rp-pw-err');
        errBox.innerHTML = '';
        const newPassword = document.getElementById('rp-fb-pw').value;
        const repeatPassword = document.getElementById('rp-fb-pw2').value;
        if (newPassword.length < 8) {
          errBox.innerHTML = noticeBox('danger', 'Password must be at least 8 characters long.');
          return;
        }
        if (newPassword !== repeatPassword) {
          errBox.innerHTML = noticeBox('danger', 'Passwords do not match.');
          return;
        }
        try {
          const { idToken } = await confirmFirebaseResetPassword(query.oobCode, newPassword, fbEmail);
          if (idToken) {
            await api('/api/auth/firebase-sync-password', {
              method: 'POST',
              body: { idToken, newPassword },
            }).catch(() => {});
          }
          state.pendingResetEmail = '';
          state.pendingResetToken = '';
          await refreshSession();
          showToast('Password updated! Sign in with your new password.');
          navigate('/login', { replace: true });
        } catch (err) {
          errBox.innerHTML = noticeBox('danger', err.message || 'Could not reset password.');
        }
      };
    } catch (err) {
      const errBox = document.getElementById('rp-err');
      if (errBox) errBox.innerHTML = noticeBox('danger', err.message || 'This reset link is invalid or expired.');
    }
    return;
  }

  const emailFromQuery = query.email || '';
  if (emailFromQuery) state.pendingResetEmail = emailFromQuery;

  if (!state.pendingResetEmail) {
    return navigate('/forgot-password', { replace: true });
  }

  const methods = state.pendingResetMethods || { passkey: false, totp: false };
  const hasAlt = Boolean(methods.passkey || methods.totp);
  let cooldownTimer;

  const renderStep2NewPassword = () => {
    root().innerHTML = isotopeHeroAuthLayout({
      title: t('new_pw_title'),
      subtitle: t('new_pw_sub'),
      backHref: '/forgot-password',
      body: `
        <div id="rp-pw-err"></div>
        <form id="rp-pw-form" class="stack-sm" style="gap:var(--space-3);">
          ${splitPasswordField({
            id: 'rp-pw',
            name: 'newPassword',
            label: t('new_pw_title'),
            placeholder: t('new_pw_ph'),
            autocomplete: 'new-password',
          })}
          ${splitPasswordField({
            id: 'rp-pw2',
            name: 'repeatPassword',
            label: t('repeat_pw_ph'),
            placeholder: t('repeat_pw_ph'),
            autocomplete: 'new-password',
          })}
          <button type="submit" class="iso-btn iso-btn--primary iso-btn--block auth-cta iso-act">${t('save_new_pw')}</button>
        </form>
      `,
    });
    bindGlobalUiHelpers();

    document.getElementById('rp-pw-form').onsubmit = async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('rp-pw-err');
      errBox.innerHTML = '';
      const newPassword = document.getElementById('rp-pw').value;
      const repeatPassword = document.getElementById('rp-pw2').value;
      try {
        const res = await api('/api/auth/reset-password', {
          method: 'POST',
          body: {
            email: state.pendingResetEmail,
            resetToken: state.pendingResetToken,
            newPassword,
            repeatPassword,
          },
        });
        state.pendingResetEmail = '';
        state.pendingResetToken = '';
        await refreshSession();
        showToast(res.message);
        navigate('/login', { replace: true });
      } catch (err) {
        errBox.innerHTML = noticeBox('danger', err.message);
      }
    };
  };

  // Direct email link click: /reset-password?token=...&email=...
  if (query.token && state.pendingResetEmail) {
    root().innerHTML = isotopeHeroAuthLayout({
      title: t('verify_reset_title'),
      subtitle: state.pendingResetEmail,
      backHref: '/forgot-password',
      body: `
        <div class="iso-card stack-sm text-center" style="justify-items:center;padding-block:var(--space-6);background:var(--bg-surface);">
          <span class="cg iso-orbit" style="transform:scale(1.5);margin-bottom:var(--space-2);color:var(--brand-primary);" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <strong class="t-title-md">Verifying reset link…</strong>
        </div>
        <div id="rp-err"></div>
      `,
    });
    bindGlobalUiHelpers();
    try {
      const res = await api('/api/auth/reset-password/verify-code', {
        method: 'POST',
        body: { email: state.pendingResetEmail, token: query.token },
      });
      state.pendingResetToken = res.resetToken;
      renderStep2NewPassword();
    } catch (err) {
      const errBox = document.getElementById('rp-err');
      if (errBox) errBox.innerHTML = noticeBox('danger', err.message);
    }
    return;
  }

  const renderStep1WaitForLink = () => {
    const altHtml = hasAlt ? `
      <div class="auth-or">${t('try_another_way')}</div>
      <div class="stack-sm">
        ${methods.passkey ? `
          <button type="button" id="rp-alt-passkey" class="iso-btn iso-btn--secondary iso-btn--pill iso-btn--block iso-act">
            ${icon('key', 'icon-sm')}<span>${t('use_passkey')}</span>
          </button>` : ''}
        ${methods.totp ? `
          <button type="button" id="rp-alt-totp-toggle" class="iso-btn iso-btn--secondary iso-btn--pill iso-btn--block iso-act">
            ${icon('shield', 'icon-sm')}<span>${t('use_totp')}</span>
          </button>
          <form id="rp-totp-form" class="stack-sm" hidden style="padding-top:var(--space-1);">
            <input class="iso-field t-kpi text-center num" id="rp-totp-code" maxlength="6" inputmode="numeric" placeholder="000000" required>
            <button type="submit" class="iso-btn iso-btn--primary iso-btn--pill iso-btn--block iso-act">${t('verify_totp_btn')}</button>
          </form>` : ''}
      </div>
    ` : '';

    root().innerHTML = isotopeHeroAuthLayout({
      title: t('verify_reset_title'),
      subtitle: state.pendingResetEmail,
      backHref: '/forgot-password',
      body: `
        <div class="iso-card stack-sm text-center" style="justify-items:center;padding-block:var(--space-6);background:var(--bg-surface);">
          <span class="cg iso-orbit" style="transform:scale(1.5);margin-bottom:var(--space-2);color:var(--brand-primary);" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <strong class="t-title-md">Reset link sent</strong>
          <p class="t-caption secondary" style="max-width:20rem;">Open the link we sent to your inbox (or spam) to set a new password. The link expires in 15 minutes.</p>
        </div>
        <div id="rp-err"></div>
        <div class="row-between">
          <button type="button" id="rp-resend" class="iso-btn iso-btn--secondary iso-btn--pill iso-act" style="min-height:2.75rem;">${t('resend_code')}</button>
          <a href="/forgot-password" data-link class="iso-btn iso-btn--quiet iso-act">${t('change_email')}</a>
        </div>
        ${altHtml}
      `,
    });
    bindGlobalUiHelpers();

    const errBox = document.getElementById('rp-err');
    const resendBtn = document.getElementById('rp-resend');
    const startCooldown = (sec = 60) => {
      let left = sec;
      resendBtn.disabled = true;
      clearInterval(cooldownTimer);
      resendBtn.textContent = `${t('resend_code')} (${left}s)`;
      cooldownTimer = setInterval(() => {
        left -= 1;
        if (left > 0) resendBtn.textContent = `${t('resend_code')} (${left}s)`;
        else { clearInterval(cooldownTimer); resendBtn.disabled = false; resendBtn.textContent = t('resend_code'); }
      }, 1000);
    };
    if (state.pendingResetResendSec > 0) startCooldown(state.pendingResetResendSec);

    resendBtn.onclick = async () => {
      errBox.innerHTML = '';
      try {
        const res = await api('/api/auth/forgot-password', { method: 'POST', body: { email: state.pendingResetEmail } });
        startCooldown(res.resendAfterSec || 60);
        errBox.innerHTML = noticeBox('success', 'New reset link sent. Check your inbox or spam folder.');
      } catch (err) {
        errBox.innerHTML = noticeBox('warning', err.message);
      }
    };

    const pkBtn = document.getElementById('rp-alt-passkey');
    if (pkBtn) {
      pkBtn.onclick = async () => {
        errBox.innerHTML = '';
        try {
          const res = await api('/api/auth/reset-password/verify-passkey', {
            method: 'POST',
            body: { email: state.pendingResetEmail },
          });
          clearInterval(cooldownTimer);
          state.pendingResetToken = res.resetToken;
          renderStep2NewPassword();
        } catch (err) {
          errBox.innerHTML = noticeBox('danger', err.message);
        }
      };
    }

    const totpToggle = document.getElementById('rp-alt-totp-toggle');
    const totpForm = document.getElementById('rp-totp-form');
    if (totpToggle && totpForm) {
      totpToggle.onclick = () => {
        totpForm.hidden = !totpForm.hidden;
        if (!totpForm.hidden) document.getElementById('rp-totp-code').focus();
      };
      totpForm.onsubmit = async (e) => {
        e.preventDefault();
        errBox.innerHTML = '';
        try {
          const res = await api('/api/auth/reset-password/verify-totp', {
            method: 'POST',
            body: { email: state.pendingResetEmail, code: document.getElementById('rp-totp-code').value.trim() },
          });
          clearInterval(cooldownTimer);
          state.pendingResetToken = res.resetToken;
          renderStep2NewPassword();
        } catch (err) {
          errBox.innerHTML = noticeBox('danger', err.message);
        }
      };
    }
  };

  renderStep1WaitForLink();
  return () => clearInterval(cooldownTimer);
}

/* === /terms & /privacy === */
export function renderLegal(kind) {
  const isTerms = kind === 'terms';
  root().innerHTML = authLayout({
    title: isTerms ? 'Terms of Service' : 'Privacy Policy',
    subtitle: 'Effective 26 December 2026 · Draft v2',
    backHref: state.user ? '/hub' : '/login',
    body: `<div class="iso-card stack">
      ${isTerms ? `
        <p class="t-body">Isotope helps shared messes track four kinds of money: Meals, Utility, Seat rent, and Bazar. All calculations run server-side in Asia/Dhaka time using integer paisa.</p>
        <p class="t-body">Only the mess manager's verification turns a payment solid (Paid). Members remain responsible for settling balances recorded before leaving.</p>
        <p class="t-body">One active mess is allowed per account at a time.</p>
      ` : `
        <p class="t-body">Isotope collects only your name, email, mobile number, date of birth, and mess ledger records. Passwords are stored as salted memory-hard hashes and sessions use HttpOnly cookies.</p>
        <p class="t-body">Under the Bangladesh Personal Data Protection Act 2026, users under 18 require verified parent/guardian consent. You can export your data or delete your account anytime (after leaving any active mess).</p>
        <p class="t-body">Minimum transaction records are preserved if balances remain unsettled at deletion.</p>
      `}
    </div>`,
  });
  bindGlobalUiHelpers();
}
