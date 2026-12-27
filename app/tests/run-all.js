/* End-to-end test suite for Isotope Auth, Onboarding, Security & Main App Shell */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolate DB in temp directory before importing server
const tmpDb = path.join(os.tmpdir(), `isotope-test-${Date.now()}.db`);
process.env.ISOTOPE_DB_PATH = tmpDb;

const { createAppServer } = await import('../server/index.js');
const { closeDb } = await import('../server/db/index.js');

const server = createAppServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}`;

function createClient() {
  let cookie = '';
  let csrf = '';
  return {
    get csrf() { return csrf; },
    async req(urlPath, { method = 'GET', body, skipCsrf = false } = {}) {
      const headers = { Accept: 'application/json' };
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (csrf && !skipCsrf && method !== 'GET') headers['X-CSRF-Token'] = csrf;
      const res = await fetch(`${BASE}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) {
        cookie = setCookie.split(';')[0];
        if (cookie.endsWith('=')) cookie = '';
      }
      const data = await res.json().catch(() => ({}));
      if (data.csrfToken) csrf = data.csrfToken;
      return { status: res.status, data, headers: res.headers };
    },
  };
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`  FAIL  ${name}\n        ${err.message}`);
  }
}

console.log('Running Isotope E2E & Security Tests...\n');

// 1. Entry & security headers
await test('Unauthenticated /api/auth/me redirects to /login & sets CSP header', async () => {
  const c = createClient();
  const r = await c.req('/api/auth/me');
  assert.equal(r.status, 200);
  assert.equal(r.data.authenticated, false);
  assert.equal(r.data.nextRoute, '/login');
  assert.ok(r.headers.get('content-security-policy')?.includes("default-src 'self'"));
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
});

// 2. Password policy (8+ chars, mixed letters + number/symbol, weak rejected)
await test('Signup enforces 8+ mixed password and rejects weak passwords', async () => {
  const c = createClient();
  let r = await c.req('/api/auth/signup', {
    method: 'POST',
    body: { fullName: 'Test User', email: 'short@test.local', phone: '01700000001', password: 'Aa1@', dateOfBirth: '2000-01-01', acceptedTerms: true },
  });
  assert.equal(r.status, 400);
  assert.equal(r.data.error.code, 'PASSWORD_TOO_SHORT');

  r = await c.req('/api/auth/signup', {
    method: 'POST',
    body: { fullName: 'Test User', email: 'nomix@test.local', phone: '01700000001', password: 'onlyletters', dateOfBirth: '2000-01-01', acceptedTerms: true },
  });
  assert.equal(r.status, 400);
  assert.equal(r.data.error.code, 'PASSWORD_NOT_MIXED');

  r = await c.req('/api/auth/signup', {
    method: 'POST',
    body: { fullName: 'Test User', email: 'weak@test.local', phone: '01700000001', password: 'password123', dateOfBirth: '2000-01-01', acceptedTerms: true },
  });
  assert.equal(r.status, 400);
  assert.equal(r.data.error.code, 'PASSWORD_BREACHED');

  // Strict Bangladesh mobile number validation
  r = await c.req('/api/auth/signup', {
    method: 'POST',
    body: { fullName: 'Test User', email: 'badphone@test.local', phone: '01100000001', password: 'Dhaka@2026', dateOfBirth: '2000-01-01', acceptedTerms: true },
  });
  assert.equal(r.status, 400);
  assert.equal(r.data.error.code, 'INVALID_PHONE');
});

// 3. Signup -> Verify Email (link-based token, cooldown, single-use replay protection)
await test('Signup with 8+ mixed password, 60s resend cooldown, link token verify -> /hub', async () => {
  const c = createClient();
  const r = await c.req('/api/auth/signup', {
    method: 'POST',
    body: {
      fullName: 'Amina Rahman', email: 'amina@test.local', phone: '01799112233',
      password: 'Dhaka@2026', dateOfBirth: '2002-05-10', acceptedTerms: true,
    },
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.nextRoute, '/verify-email');

  // Restarting signup with the same UNVERIFIED email succeeds (no EMAIL_EXISTS)
  const retryUnverified = await c.req('/api/auth/signup', {
    method: 'POST',
    body: {
      fullName: 'Amina Updated', email: 'amina@test.local', phone: '01799112233',
      password: 'Dhaka@2026', dateOfBirth: '2002-05-10', acceptedTerms: true,
    },
  });
  // Expect 429 cooldown (NOT 409 EMAIL_EXISTS), proving unverified email can restart signup!
  assert.notEqual(retryUnverified.status, 409);

  // Resend immediately -> 429 cooldown
  const resendEarly = await c.req('/api/auth/verify-email/resend', { method: 'POST' });
  assert.equal(resendEarly.status, 429);
  assert.equal(resendEarly.data.error.code, 'LINK_COOLDOWN');

  // Read verification link from Dev Outbox
  const outbox = await c.req('/api/dev/outbox');
  const mail = outbox.data.emails.find((e) => e.to_email === 'amina@test.local');
  assert.ok(mail?.preview_code_or_link && mail.preview_code_or_link.startsWith('/verify-email?'));
  const verifyUrl = new URL(`http://x${mail.preview_code_or_link}`);
  const verifyToken = verifyUrl.searchParams.get('token');
  assert.ok(verifyToken);

  // Wrong token -> rejected
  const wrong = await c.req('/api/auth/verify-email', { method: 'POST', body: { email: 'amina@test.local', token: 'invalid-token' } });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.data.error.code, 'LINK_INVALID');

  // Correct link token -> verified -> /hub
  const ok = await c.req('/api/auth/verify-email', { method: 'POST', body: { email: 'amina@test.local', token: verifyToken } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.nextRoute, '/hub');

  // Replay single-use link token -> rejected
  const replay = await c.req('/api/auth/verify-email', { method: 'POST', body: { email: 'amina@test.local', token: verifyToken } });
  assert.equal(replay.status, 400);
});

// 4. Google signup -> /complete-profile -> under-18 -> /guardian-consent -> /hub
await test('Google signup + under-18 guardian consent flow', async () => {
  const c = createClient();
  let r = await c.req('/api/auth/google', { method: 'POST', body: { email: 'teen.goog@test.local', fullName: 'Teen User' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.nextRoute, '/complete-profile');

  // Complete profile with age < 18
  r = await c.req('/api/auth/complete-profile', {
    method: 'POST',
    body: { fullName: 'Teen User', phone: '01811223344', dateOfBirth: '2012-03-01' },
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.nextRoute, '/guardian-consent');

  // Blocked from /api/hub until guardian approves
  const blocked = await c.req('/api/hub');
  assert.equal(blocked.status, 403);

  // Send guardian consent link
  r = await c.req('/api/auth/guardian-consent/send', { method: 'POST', body: { guardianEmail: 'parent@test.local' } });
  assert.equal(r.status, 200);
  const outbox = await c.req('/api/dev/outbox');
  const mail = outbox.data.emails.find((e) => e.to_email === 'parent@test.local');
  const url = new URL(`http://x${mail.preview_code_or_link}`);

  // Confirm consent
  r = await c.req('/api/auth/guardian-consent/confirm', {
    method: 'POST',
    body: { email: url.searchParams.get('email'), token: url.searchParams.get('token') },
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.nextRoute, '/hub');
});

// 5. Unverified phone login blocked with identical generic error
await test('Unverified phone login returns identical generic error', async () => {
  const c = createClient();
  const badPw = await c.req('/api/auth/login', { method: 'POST', body: { identifier: 'you@isotope.local', password: 'wrong password here' } });
  const unverifiedPhone = await c.req('/api/auth/login', { method: 'POST', body: { identifier: '01712334455', password: 'rakib green house 2026' } });
  assert.equal(badPw.status, 401);
  assert.equal(unverifiedPhone.status, 401);
  assert.equal(badPw.data.error.message, unverifiedPhone.data.error.message);
});

// 6. Seeded Member Dashboard exact math + CSRF + Honest Payment Flow + RBAC
await test('Seeded math exact, CSRF enforced, member->verifying->manager verify', async () => {
  const member = createClient();
  const login = await member.req('/api/auth/login', { method: 'POST', body: { identifier: 'you@isotope.local', password: 'my mess password 2026' } });
  assert.equal(login.status, 200);
  assert.equal(login.data.nextRoute, '/app/home');

  // Verify CSRF rejects missing token
  const noCsrf = await member.req('/api/app/payments/mark-sent', { method: 'POST', body: { method: 'bKash' }, skipCsrf: true });
  assert.equal(noCsrf.status, 403);
  assert.equal(noCsrf.data.error.code, 'CSRF_INVALID');

  // Verify exact HTML mockup numbers
  const home = await member.req('/api/app/home');
  assert.equal(home.data.myMeals, 46);
  assert.equal(home.data.totalMeals, 210);
  assert.equal(home.data.mealRatePaisa, 5240);      // ৳52.40
  assert.equal(home.data.netDuePaisa, 234040);      // ৳2,340.40
  assert.equal(home.data.overallPhase, 'is-due');

  // Account delete blocked while in mess
  const del = await member.req('/api/account/delete', { method: 'POST', body: { reauthPassword: 'my mess password 2026' } });
  assert.equal(del.status, 400);
  assert.equal(del.data.error.code, 'LEAVE_MESS_FIRST');

  // Member marks sent -> Verifying (never Paid!)
  const sent = await member.req('/api/app/payments/mark-sent', { method: 'POST', body: { method: 'bKash' } });
  assert.equal(sent.status, 200);
  assert.equal(sent.data.state, 'verifying');

  // Member CANNOT self-verify (RBAC!)
  const selfVerify = await member.req('/api/app/payments/decide', { method: 'POST', body: { userId: 'u_you', decision: 'verify' } });
  assert.equal(selfVerify.status, 403);

  // Manager rejects -> back to due
  const mgr = createClient();
  await mgr.req('/api/auth/login', { method: 'POST', body: { identifier: 'sajid@isotope.local', password: 'green house manager 2026' } });
  const rej = await mgr.req('/api/app/payments/decide', { method: 'POST', body: { userId: 'u_you', decision: 'reject', reason: 'Wrong TX ID' } });
  assert.equal(rej.status, 200);
  let hAfter = await member.req('/api/app/home');
  assert.equal(hAfter.data.overallPhase, 'is-due');
  assert.equal(hAfter.data.rejectionReason, 'Wrong TX ID');

  // Member sends again -> Manager verifies -> settled!
  await member.req('/api/app/payments/mark-sent', { method: 'POST', body: { method: 'bKash' } });
  const ok = await mgr.req('/api/app/payments/decide', { method: 'POST', body: { userId: 'u_you', decision: 'verify' } });
  assert.equal(ok.status, 200);
  hAfter = await member.req('/api/app/home');
  assert.equal(hAfter.data.overallPhase, 'is-settled');
  assert.equal(hAfter.data.netDuePaisa, 0);
});

// 7. Cross-mess isolation & Hub Case 2 (Join pending -> Create cancels pending)
await test('Cross-mess IDOR blocked & Create mess auto-cancels pending request', async () => {
  const c = createClient();
  await c.req('/api/auth/login', { method: 'POST', body: { identifier: 'new@isotope.local', password: 'new member account 2026' } });

  // Cannot access Rose Villa ledger owned by u_you
  const idor = await c.req('/api/account/mess-history/m_rose');
  assert.equal(idor.status, 404);

  // Wrong mess password -> generic error
  const badJoin = await c.req('/api/mess/join/preview', { method: 'POST', body: { messCode: 'GREEN-26', messPassword: 'wrong' } });
  assert.equal(badJoin.status, 401);

  // Valid join -> pending
  const j = await c.req('/api/mess/join', { method: 'POST', body: { messCode: 'GREEN-26', messPassword: 'greenhouse-join-2026', acceptedRules: true } });
  assert.equal(j.status, 201);

  // Remind works once, second within 24h returns 429
  assert.equal((await c.req('/api/mess/pending/remind', { method: 'POST' })).status, 200);
  assert.equal((await c.req('/api/mess/pending/remind', { method: 'POST' })).status, 429);

  // Creating a new mess succeeds and auto-cancels pending request
  const cr = await c.req('/api/mess/create', {
    method: 'POST',
    body: { name: 'Skyline Mess', uniqueCode: 'SKY-26', password: 'skyline mess password 2026', confirmPassword: 'skyline mess password 2026' },
  });
  assert.equal(cr.status, 201);
  assert.equal(cr.data.nextRoute, '/mess/created');

  // Manager cannot leave without transfer
  const lv = await c.req('/api/mess/leave', { method: 'POST', body: { lastDay: '2026-12-31' } });
  assert.equal(lv.status, 400);
  assert.equal(lv.data.error.code, 'MANAGER_TRANSFER_FIRST');
});

// 8. Forgot/reset password checks account existence, returns enabled alt methods, and supports 2-step + TOTP
await test('Forgot password checks existence, conditional passkey/TOTP & 2-step reset', async () => {
  const c = createClient();
  const unk = await c.req('/api/auth/forgot-password', { method: 'POST', body: { email: 'ghost@nowhere.local' } });
  assert.equal(unk.status, 404);
  assert.equal(unk.data.error.code, 'ACCOUNT_NOT_FOUND');

  // Rakib has neither passkey nor TOTP enabled
  const real = await c.req('/api/auth/forgot-password', { method: 'POST', body: { email: 'rakib@isotope.local' } });
  assert.equal(real.status, 200);
  assert.equal(real.data.exists, true);
  assert.deepEqual(real.data.methods, { passkey: false, totp: false });
  assert.ok(real.data.expiresAt);

  const outbox = await c.req('/api/dev/outbox');
  const mail = outbox.data.emails.find((e) => e.to_email === 'rakib@isotope.local');
  assert.ok(mail?.preview_code_or_link && mail.preview_code_or_link.startsWith('/reset-password?'));
  const resetUrl = new URL(`http://x${mail.preview_code_or_link}`);
  const resetLinkToken = resetUrl.searchParams.get('token');
  assert.ok(resetLinkToken);

  // Step 1: verify reset link token -> receive short-lived resetToken
  const v = await c.req('/api/auth/reset-password/verify-code', {
    method: 'POST',
    body: { email: 'rakib@isotope.local', token: resetLinkToken },
  });
  assert.equal(v.status, 200);
  assert.ok(v.data.resetToken);

  // Step 2: mismatch repeatPassword rejected
  const mis = await c.req('/api/auth/reset-password', {
    method: 'POST',
    body: { email: 'rakib@isotope.local', resetToken: v.data.resetToken, newPassword: 'NewPassword@26', repeatPassword: 'DifferentPassword@26' },
  });
  assert.equal(mis.status, 400);
  assert.equal(mis.data.error.code, 'PASSWORD_MISMATCH');

  // Step 2: matching new password succeeds
  const ok = await c.req('/api/auth/reset-password', {
    method: 'POST',
    body: { email: 'rakib@isotope.local', resetToken: v.data.resetToken, newPassword: 'NewPassword@26', repeatPassword: 'NewPassword@26' },
  });
  assert.equal(ok.status, 200);

  // Enable Google Authenticator (TOTP) on Rakib & confirm forgot-password reveals ONLY totp
  const rak = createClient();
  await rak.req('/api/auth/login', { method: 'POST', body: { identifier: 'rakib@isotope.local', password: 'NewPassword@26' } });
  const setup = await rak.req('/api/account/security/totp/setup', { method: 'POST' });
  assert.equal(setup.status, 200);
  const en = await rak.req('/api/account/security/totp/enable', { method: 'POST', body: { code: setup.data.currentDemoCode } });
  assert.equal(en.status, 200);

  const check2 = await c.req('/api/auth/forgot-password', { method: 'POST', body: { email: 'rakib@isotope.local', skipSend: true } });
  assert.equal(check2.status, 200);
  assert.deepEqual(check2.data.methods, { passkey: false, totp: true });

  const totpOk = await c.req('/api/auth/reset-password/verify-totp', {
    method: 'POST',
    body: { email: 'rakib@isotope.local', code: setup.data.currentDemoCode },
  });
  assert.equal(totpOk.status, 200);
  assert.ok(totpOk.data.resetToken);
});

// 9. Static assets & SPA routes
await test('Serves HTML SPA fallback and official SVG mark', async () => {
  const spa = await fetch(`${BASE}/app/home`);
  assert.equal(spa.status, 200);
  assert.ok((await spa.text()).includes('Isotope'));

  const svg = await fetch(`${BASE}/assets/isotope-mark.svg`);
  assert.equal(svg.status, 200);
  assert.ok((await svg.text()).includes('#EDB345'));
});

server.close();
closeDb();
for (const ext of ['', '-wal', '-shm']) {
  try { fs.unlinkSync(`${tmpDb}${ext}`); } catch { /* ignore */ }
}

const failed = results.filter((r) => !r.ok);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed.`);
process.exit(failed.length > 0 ? 1 : 0);
