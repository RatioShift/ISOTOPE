/* System State pages (Page tree section 5) */
import { navigate } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { authLayout, bindGlobalUiHelpers } from '../../ui/components.js';

const root = () => document.getElementById('root');

export function renderSystemState({ kind = 'not_found', message = '' }) {
  const map = {
    offline: {
      ic: 'wifi-off',
      title: 'You are offline',
      body: 'No internet connection. Your due figures remain safe and will not be marked Verifying until your request reaches the server.',
      cta: 'Retry connection',
      href: '/',
    },
    session_expired: {
      ic: 'clock',
      title: 'Session expired',
      body: 'For your security, please sign in again. Sessions expire after 14 days idle or 30 days total.',
      cta: 'Sign in',
      href: '/login',
    },
    rate_limited: {
      ic: 'shield',
      title: 'Too many attempts',
      body: message || 'Please wait a few minutes before trying again.',
      cta: 'Back to sign in',
      href: '/login',
    },
    denied: {
      ic: 'shield',
      title: 'Access denied',
      body: message || 'You do not have permission to view this page or mess data.',
      cta: 'Go to Hub',
      href: '/hub',
    },
    server_error: {
      ic: 'circle-alert',
      title: 'Server error',
      body: message || 'Something went wrong on our side. No data was lost — please try again.',
      cta: 'Try again',
      href: '/',
    },
    not_found: {
      ic: 'circle-alert',
      title: 'Page not found',
      body: 'The page you requested does not exist.',
      cta: 'Go home',
      href: '/',
    },
  };
  const info = map[kind] || map.not_found;
  root().innerHTML = authLayout({
    title: info.title,
    body: `<div class="iso-card stack text-center" style="justify-items:center;padding-block:var(--space-8);">
      <span style="color:var(--icon-default);">${icon(info.ic, 'icon-lg')}</span>
      <p class="t-body secondary">${info.body}</p>
      <a href="${info.href}" data-link class="iso-btn iso-btn--primary iso-act" id="sys-cta">${info.cta}</a>
    </div>`,
  });
  bindGlobalUiHelpers();
  if (kind === 'offline') {
    document.getElementById('sys-cta').onclick = (e) => {
      e.preventDefault();
      if (navigator.onLine) navigate('/');
    };
  }
}
