/* Reusable UI primitives — DRY components matching Isotope v4 Four Cells */
import { icon } from './icons.js';
import { esc, formatDateTime } from './format.js';
import { api, state } from '../core/api.js';
import { getLang, setLang, langToggleBtn } from './i18n.js';

export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('isotope-theme', theme);
  document.querySelectorAll('[data-logo-mark]').forEach((img) => {
    img.src = theme === 'dark' ? '/assets/isotope-mark-reverse.svg' : '/assets/isotope-mark.svg';
  });
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(theme === 'dark'));
    btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon', 'icon-sm');
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  });
}

export function initTheme() {
  const saved = localStorage.getItem('isotope-theme');
  const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  setTheme(saved || preferred);
}

export function brandLockup({ href = '/', label = true } = {}) {
  const src = getTheme() === 'dark' ? '/assets/isotope-mark-reverse.svg' : '/assets/isotope-mark.svg';
  return `<a class="brand-lockup" href="${esc(href)}" data-link>
    <img data-logo-mark src="${src}" alt="Isotope">
    ${label ? `<span class="wordmark t-title-lg">Is<span class="o-light">o</span>t<span class="o-heavy">o</span>pe</span>` : ''}
  </a>`;
}

export function themeToggleBtn() {
  const dark = getTheme() === 'dark';
  return `<button type="button" class="iso-icon-btn iso-act" data-theme-toggle aria-pressed="${dark}" aria-label="${dark ? 'Switch to light mode' : 'Switch to dark mode'}">${icon(dark ? 'sun' : 'moon', 'icon-sm')}</button>`;
}

export function cellGlyph(activeKey = 'all') {
  const keys = ['meals', 'utility', 'rent', 'bazar'];
  return `<span class="cg k-${esc(activeKey)}" aria-hidden="true">${keys.map((k) => `<i class="${k === activeKey || activeKey === 'all' ? 'on' : ''}"></i>`).join('')}</span>`;
}

export function avatarHtml(user, { className = 'av', style = '' } = {}) {
  const name = user?.fullName || user?.email || 'U';
  const initial = String(name).trim()[0].toUpperCase();
  if (user?.photoUrl) {
    return `<img src="${esc(user.photoUrl)}" alt="${esc(name)}" class="${esc(className)}" style="object-fit:cover;${style}" referrerpolicy="no-referrer">`;
  }
  return `<span class="${esc(className)}" style="${style}" aria-hidden="true">${esc(initial)}</span>`;
}

export function monthGlyph(cells) {
  const order = ['meals', 'utility', 'rent', 'bazar'];
  const map = Object.fromEntries((cells || []).map((c) => [c.key, c.state]));
  return `<span class="iso-month" aria-hidden="true">${order.map((k) => {
    const st = map[k];
    const cls = st === 'settled' ? 'is-settled' : st === 'verifying' ? 'is-live' : st === 'due' ? 'is-due' : '';
    return `<i class="k-${k} ${cls}"></i>`;
  }).join('')}</span>`;
}

export function noticeBox(variant, text) {
  const ic = variant === 'success' ? 'check' : variant === 'danger' ? 'circle-alert' : variant === 'warning' ? 'clock' : 'circle-alert';
  return `<div class="notice notice--${esc(variant)}" role="${variant === 'danger' ? 'alert' : 'status'}">${icon(ic, 'icon-sm')}<span>${esc(text)}</span></div>`;
}

export function passwordField({ id, name, label, autocomplete = 'current-password', placeholder = '', help = '', required = true }) {
  return `<div class="field-group">
    <label class="field-label" for="${esc(id)}">${esc(label)}</label>
    <div class="password-wrap">
      <input class="iso-field" type="password" id="${esc(id)}" name="${esc(name)}" autocomplete="${esc(autocomplete)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''}>
      <button type="button" class="iso-icon-btn iso-act" data-toggle-pw="${esc(id)}" aria-label="Show password">${icon('eye', 'icon-sm')}</button>
    </div>
    ${help ? `<span class="field-help">${esc(help)}</span>` : ''}
  </div>`;
}

export function bindPasswordToggles(root = document) {
  root.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePw);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.innerHTML = icon(show ? 'eye-off' : 'eye', 'icon-sm');
    });
  });
}

let toastTimer;
export function showToast(message, { actionLabel = null, onAction = null, durationMs = 4800 } = {}) {
  const el = document.getElementById('toast');
  const msg = document.getElementById('toast-msg');
  const act = document.getElementById('toast-action');
  msg.textContent = message;
  clearTimeout(toastTimer);
  if (actionLabel && onAction) {
    act.textContent = actionLabel;
    act.hidden = false;
    act.onclick = () => { el.hidden = true; onAction(); };
  } else {
    act.hidden = true;
    toastTimer = setTimeout(() => { el.hidden = true; }, durationMs);
  }
  el.hidden = false;
}

export function openSheet(html, onBind) {
  const sheet = document.getElementById('global-sheet');
  sheet.innerHTML = `<span class="sheet-grab" aria-hidden="true"></span>${html}`;
  sheet.showModal();
  sheet.querySelectorAll('[data-close-sheet]').forEach((b) => b.onclick = () => sheet.close());
  sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
  if (onBind) onBind(sheet);
  return sheet;
}

export function openDialog(html, onBind) {
  const dlg = document.getElementById('global-dialog');
  dlg.innerHTML = html;
  dlg.showModal();
  dlg.querySelectorAll('[data-close-dialog]').forEach((b) => b.onclick = () => dlg.close());
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  if (onBind) onBind(dlg);
  return dlg;
}

export function devOutboxButton() {
  if (!state.features?.demoMode) return '';
  return `<button type="button" class="dev-pill iso-act" data-open-outbox title="Inspect simulated verification codes & emails">${icon('inbox', 'icon-xs')}<span>Dev Email Outbox</span></button>`;
}

export function bindGlobalUiHelpers(root = document) {
  root.querySelectorAll('[data-theme-toggle]').forEach((b) => {
    b.onclick = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');
  });
  root.querySelectorAll('[data-lang-toggle]').forEach((b) => {
    b.onclick = () => setLang(getLang() === 'bn' ? 'en' : 'bn');
  });
  root.querySelectorAll('[data-open-outbox]').forEach((b) => {
    b.onclick = openDevOutbox;
  });
  bindPasswordToggles(root);
}

export async function openDevOutbox() {
  openSheet(`<div class="stack">
    <div class="row-between"><h2 class="t-title-lg">Dev Email Outbox</h2><button type="button" class="iso-icon-btn iso-act" data-close-sheet aria-label="Close">${icon('x')}</button></div>
    <p class="t-caption muted">Local preview of outgoing verification codes, password reset codes, guardian links, and security alerts. Disabled in production.</p>
    <div id="outbox-list" class="stack-sm"><p class="t-caption muted">Loading...</p></div>
  </div>`, async (sheet) => {
    const box = sheet.querySelector('#outbox-list');
    try {
      const { emails } = await api('/api/dev/outbox');
      if (!emails.length) {
        box.innerHTML = `<div class="iso-card"><p class="t-caption muted">No emails yet. Trigger signup, password reset, email change, or guardian consent.</p></div>`;
        return;
      }
      box.innerHTML = emails.map((em) => `<div class="iso-card stack-sm">
        <div class="row-between">
          <span class="badge badge--info">${esc(em.to_email)}</span>
          <span class="t-caption muted">${esc(formatDateTime(em.created_at))}</span>
        </div>
        <strong class="t-amount">${esc(em.subject)}</strong>
        ${em.preview_code_or_link ? `<div class="row-between" style="background:var(--bg-surface-subtle);padding:var(--space-2) var(--space-3);border-radius:var(--radius-chip);">
          <code class="t-amount num" style="word-break:break-all;">${esc(em.preview_code_or_link)}</code>
          <button type="button" class="iso-btn iso-btn--quiet iso-act" data-copy-val="${esc(em.preview_code_or_link)}">Copy</button>
        </div>` : ''}
        <p class="t-caption secondary" style="white-space:pre-line;">${esc(em.body_text)}</p>
      </div>`).join('');
      box.querySelectorAll('[data-copy-val]').forEach((btn) => {
        btn.onclick = async () => {
          try { await navigator.clipboard.writeText(btn.dataset.copyVal); btn.textContent = 'Copied'; }
          catch { btn.textContent = 'Select'; }
        };
      });
    } catch (e) {
      box.innerHTML = noticeBox('warning', e.message);
    }
  });
}

export function authLayout({ title, subtitle = '', body, footer = '', backHref = null }) {
  return `<div class="auth-shell">
    <main class="auth-main">
      <div class="auth-brand">
        ${backHref
          ? `<a class="iso-icon-btn iso-act" href="${esc(backHref)}" data-back aria-label="Go back">${icon('arrow-left')}</a>`
          : brandLockup({ href: '/' })}
        ${themeToggleBtn()}
      </div>
      ${backHref ? `<div style="margin-bottom:calc(-1 * var(--space-2));">${brandLockup({ href: '/' })}</div>` : ''}
      <div class="stack-sm">
        <h1 class="t-title-lg">${esc(title)}</h1>
        ${subtitle ? `<p class="t-body secondary">${esc(subtitle)}</p>` : ''}
      </div>
      ${body}
    </main>
    ${footer ? `<footer class="auth-footer">${footer}</footer>` : ''}
    ${devOutboxButton()}
  </div>`;
}

export function googleLogoSvg() {
  return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.83z"/>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.1A12 12 0 0 0 12 24z"/>
    <path fill="#FBBC05" d="M5.27 14.28a7.18 7.18 0 0 1 0-4.56v-3.1H1.28a12 12 0 0 0 0 10.76l3.99-3.1z"/>
    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l3.99 3.1C6.22 6.87 8.87 4.76 12 4.76z"/>
  </svg>`;
}

export function splitPasswordField({ id, name, label = 'Password', placeholder = 'Password', autocomplete = 'current-password', help = '', required = true }) {
  return `<div class="field-group">
    <label class="sr-only" for="${esc(id)}" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${esc(label)}</label>
    <div class="pw-split">
      <input class="iso-field" type="password" id="${esc(id)}" name="${esc(name)}" autocomplete="${esc(autocomplete)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''}>
      <button type="button" class="pw-split__eye iso-act" data-toggle-pw="${esc(id)}" aria-label="Show password">${icon('eye', 'icon-sm')}</button>
    </div>
    ${help ? `<span class="field-help">${esc(help)}</span>` : ''}
  </div>`;
}

export function isotopeHeroAuthLayout({ title, subtitle = '', body, afterCard = '', backHref = null }) {
  const heroArt = `<svg viewBox="0 0 420 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="isoGlassA" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.03"/>
      </linearGradient>
      <linearGradient id="isoGlassB" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#EDB345" stop-opacity="0.30"/>
        <stop offset="100%" stop-color="#EDB345" stop-opacity="0.02"/>
      </linearGradient>
      <linearGradient id="isoGlassC" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#7EE7D9" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#01635B" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    <!-- Concentric Isotope orbital arcs -->
    <circle cx="210" cy="118" r="108" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
    <circle cx="210" cy="118" r="158" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="1" stroke-dasharray="4 8"/>
    <circle cx="210" cy="118" r="206" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
    <!-- Architectural 13:8 Four-Cells glass silhouettes -->
    <rect x="-24" y="106" width="112" height="70" rx="22" fill="url(#isoGlassB)" stroke="rgba(255,255,255,0.14)"/>
    <rect x="334" y="-18" width="108" height="108" rx="24" fill="url(#isoGlassA)" stroke="rgba(255,255,255,0.16)"/>
    <rect x="346" y="104" width="90" height="118" rx="24" fill="url(#isoGlassC)" stroke="rgba(255,255,255,0.14)"/>
    <!-- Tiny luminous nucleus nodes -->
    <circle cx="118" cy="52" r="3" fill="#EDB345" opacity="0.85"/>
    <circle cx="304" cy="144" r="2.5" fill="#7EE7D9" opacity="0.80"/>
    <circle cx="96" cy="150" r="2" fill="#81A8FF" opacity="0.70"/>
  </svg>`;

  return `<div class="auth-shell">
    <main class="auth-main">
      <div class="auth-stage">
        <section class="auth-hero">
          <div class="auth-hero__mark-bg" aria-hidden="true">${heroArt}</div>
          <div class="auth-hero__scrim" aria-hidden="true"></div>
          <div class="auth-hero__bar">
            ${backHref
              ? `<a class="iso-icon-btn iso-act" href="${esc(backHref)}" data-back aria-label="Go back">${icon('arrow-left', 'icon-sm')}</a>`
              : `<span class="brand-lockup"><img src="/assets/isotope-mark-reverse.svg" alt="" style="width:22px;height:22px;"><span class="wordmark t-title-md">Is<span class="o-light">o</span>t<span class="o-heavy">o</span>pe</span></span>`}
            <div class="auth-hero__controls">${langToggleBtn()}${themeToggleBtn()}</div>
          </div>
          <div class="auth-hero__title">
            <h1>${esc(title)}</h1>
            ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
          </div>
        </section>
        <section class="auth-sheet">${body}</section>
      </div>
      ${afterCard}
    </main>
    ${devOutboxButton()}
  </div>`;
}
