/* Isotope Client Entry — wires Route Guard, all 6 page-tree sections, theme, & SW */
import { refreshSession } from './core/api.js';
import { registerRoute, setNotFoundHandler, startRouter, navigate, resolveRoute } from './core/router.js';
import { initTheme } from './ui/components.js';
import { initLang, onLangChange } from './ui/i18n.js';
import {
  renderLogin, renderSignup, renderVerifyEmail, renderCompleteProfile,
  renderGuardianConsent, renderForgotPassword, renderResetPassword, renderLegal,
} from './pages/auth/auth.pages.js';
import {
  renderHub, renderAccountSettings, renderMessJoin, renderMessCreate, renderMessCreated,
} from './pages/hub/hub.pages.js';
import {
  renderLeave, renderJoinRequests, renderLeaveRequests, renderTransfer,
  renderCloseMess, renderRules, renderMessSecurity,
} from './pages/mess/manager.pages.js';
import {
  renderProfileOverview, renderProfileEdit, renderMessHistory, renderMessHistoryDetail, renderAccountSecurity,
} from './pages/account/account.pages.js';
import {
  renderAppHome, renderAppMess, renderAppCalendar, renderAppMeals, renderAppBazar, renderAppMore, renderNotifications,
} from './pages/app/app-shell.pages.js';
import { renderSystemState } from './pages/system/system.pages.js';

initTheme();
initLang();
onLangChange(() => resolveRoute());

// 0. Entry & Route Guard
registerRoute('/', async () => {
  const me = await refreshSession();
  if (me.offline) return renderSystemState({ kind: 'offline' });
  navigate(me.nextRoute || '/login', { replace: true });
});
registerRoute('/terms', () => renderLegal('terms'));
registerRoute('/privacy', () => renderLegal('privacy'));

// 1. Auth
registerRoute('/login', renderLogin);
registerRoute('/signup', renderSignup);
registerRoute('/verify-email', renderVerifyEmail);
registerRoute('/complete-profile', renderCompleteProfile);
registerRoute('/guardian-consent', renderGuardianConsent);
registerRoute('/forgot-password', renderForgotPassword);
registerRoute('/reset-password', renderResetPassword);
// Firebase custom email action handler (set Action URL in Firebase Console to https://<domain>/auth/action)
registerRoute('/auth/action', ({ query }) => {
  const mode = query.mode || '';
  const oobCode = query.oobCode || '';
  if (mode === 'resetPassword' && oobCode) {
    return navigate(`/reset-password?mode=resetPassword&oobCode=${encodeURIComponent(oobCode)}`, { replace: true });
  }
  if (mode === 'verifyEmail' && oobCode) {
    return navigate(`/verify-email?mode=verifyEmail&oobCode=${encodeURIComponent(oobCode)}`, { replace: true });
  }
  return navigate('/login', { replace: true });
});

// 2. Hub
registerRoute('/hub', renderHub);
registerRoute('/mess/join', renderMessJoin);

// 3. Mess Setup, Leave & Manager
registerRoute('/mess/create', renderMessCreate);
registerRoute('/mess/created', renderMessCreated);
registerRoute('/mess/leave', renderLeave);
registerRoute('/app/mess/requests', renderJoinRequests);
registerRoute('/app/mess/leave-requests', renderLeaveRequests);
registerRoute('/app/mess/transfer', renderTransfer);
registerRoute('/app/mess/close', renderCloseMess);
registerRoute('/app/mess/rules', renderRules);
registerRoute('/app/mess/security', renderMessSecurity);

// 4. Profile & Account
registerRoute('/account/profile', renderProfileOverview);
registerRoute('/onboarding/profile', renderProfileEdit);
registerRoute('/account/settings', renderAccountSettings);
registerRoute('/account/mess-history', renderMessHistory);
registerRoute('/account/mess-history/:id', renderMessHistoryDetail);
registerRoute('/account/security', renderAccountSecurity);

// 5. System States
registerRoute('/system/offline', () => renderSystemState({ kind: 'offline' }));
registerRoute('/system/session-expired', () => renderSystemState({ kind: 'session_expired' }));
registerRoute('/system/rate-limited', () => renderSystemState({ kind: 'rate_limited' }));
registerRoute('/system/denied', () => renderSystemState({ kind: 'denied' }));
registerRoute('/system/error', () => renderSystemState({ kind: 'server_error' }));

// 6. Main App Shell
registerRoute('/app/home', renderAppHome);
registerRoute('/app/mess', renderAppMess);
registerRoute('/app/calendar', renderAppCalendar);
registerRoute('/app/meals', renderAppMeals);
registerRoute('/app/bazar', renderAppBazar);
registerRoute('/app/settings', renderAccountSettings);
registerRoute('/app/more', renderAppMore);
registerRoute('/app/notifications', renderNotifications);

setNotFoundHandler(() => renderSystemState({ kind: 'not_found' }));

// Pre-warm session state then boot router
refreshSession().finally(() => {
  startRouter();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
});

window.addEventListener('offline', () => renderSystemState({ kind: 'offline' }));
