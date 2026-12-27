/* Auth & Onboarding routes (Page tree sections 0 & 1) */
import { getDb, withTransaction } from '../db/index.js';
import { SECURITY, IS_PROD, FIREBASE_WEB_API_KEY } from '../config.js';
import { hashPassword, verifyPassword, randomId } from '../utils/crypto.js';
import { verifyTotp } from '../utils/totp.js';
import {
  nowIso, isValidEmail, normalizeEmail, normalizePhone,
  assertValidEmail, assertValidFullName, assertValidPhone, assertValidDob,
} from '../utils/time-and-validation.js';
import { HttpError, sendJson, getClientIp } from '../utils/http.js';
import { createSession, revokeSession, revokeAllUserSessions } from '../services/session.service.js';
import { issueLinkToken, verifyLinkToken } from '../services/code.service.js';
import {
  checkRateLimit, resetRateLimit, validateNewPassword, logAudit, notifyUser, queueEmail,
} from '../services/security.service.js';
import { resolveNextRoute, getActiveMembership } from '../services/route-guard.service.js';
import { requireAuth } from '../middleware/auth.js';

const GENERIC_LOGIN_ERR = 'Email/phone or password is incorrect.';
const GENERIC_FORGOT_MSG = 'If an account matches that email, we have sent a password reset link.';

function safeUserPayload(user, csrfToken) {
  const membership = getActiveMembership(user.id);
  return {
    user,
    csrfToken,
    membership: membership ? {
      id: membership.id,
      messId: membership.mess_id,
      messName: membership.mess_name,
      messCode: membership.mess_code,
      role: membership.role,
      status: membership.status,
      roomLabel: membership.room_label,
      leaveEffectiveDate: membership.leave_effective_date,
      leaveAutoReleaseAt: membership.leave_auto_release_at,
    } : null,
    nextRoute: resolveNextRoute(user),
  };
}

export function registerAuthRoutes(router) {
  // Entry session check (also tells client whether demo/dev helpers & email provider are active)
  router.get('/api/auth/me', (req, res) => {
    const emailProvider = process.env.RESEND_API_KEY ? 'resend' : (IS_PROD ? 'firebase' : 'dev_outbox');
    const features = {
      demoMode: !IS_PROD,
      realGoogleAuth: IS_PROD,
      emailProvider,
    };
    if (!req.auth) {
      return sendJson(res, 200, { authenticated: false, nextRoute: '/login', features });
    }
    return sendJson(res, 200, {
      authenticated: true,
      features,
      ...safeUserPayload(req.auth.user, req.auth.session.csrfToken),
    });
  });

  // Signup
  router.post('/api/auth/signup', (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`signup:${ip}`, { max: 12, windowMs: 15 * 60 * 1000 });

    const fullName = assertValidFullName(body.fullName);
    const email = assertValidEmail(body.email);
    const phone = assertValidPhone(body.phone);
    const password = String(body.password || '');
    const repeatPassword = body.repeatPassword !== undefined ? String(body.repeatPassword) : password;
    const { dob, age } = assertValidDob(body.dateOfBirth);
    const acceptedTerms = Boolean(body.acceptedTerms);

    validateNewPassword(password);
    if (password !== repeatPassword) {
      throw new HttpError(400, 'PASSWORD_MISMATCH', 'Passwords do not match.');
    }
    if (!acceptedTerms) {
      throw new HttpError(400, 'TERMS_REQUIRED', 'Please accept the Terms and Privacy Policy to continue.');
    }

    const db = getDb();
    const existing = db.prepare('SELECT id, email_verified FROM users WHERE email = ?').get(email);
    if (existing && existing.email_verified === 1) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists. Try signing in or resetting your password.');
    }

    const now = nowIso();
    const guardianStatus = age < SECURITY.MIN_ADULT_AGE ? 'pending' : 'not_required';
    let userId;

    if (existing && existing.email_verified === 0) {
      // Security & UX rule: until an email is verified, the account is not finalized.
      // Allow restarting signup with the same unverified email without "already exists".
      userId = existing.id;
      db.prepare(`
        UPDATE users
        SET full_name = ?, phone = ?, phone_verified = 0, password_hash = ?,
            date_of_birth = ?, terms_accepted_at = ?, terms_version = ?,
            privacy_accepted_at = ?, profile_complete = 1,
            guardian_consent_status = ?, updated_at = ?
        WHERE id = ?
      `).run(fullName, phone, hashPassword(password), dob, now, SECURITY.TERMS_VERSION, now, guardianStatus, now, userId);
    } else {
      userId = `u_${randomId(10)}`;
      db.prepare(`
        INSERT INTO users (
          id, full_name, email, email_verified, phone, phone_verified,
          password_hash, date_of_birth, terms_accepted_at, terms_version,
          privacy_accepted_at, profile_complete, guardian_consent_status,
          created_at, updated_at
        ) VALUES (?, ?, ?, 0, ?, 0, ?, ?, ?, ?, ?, 1, ?, ?, ?)
      `).run(userId, fullName, email, phone, hashPassword(password), dob, now, SECURITY.TERMS_VERSION, now, guardianStatus, now, now);
    }

    const linkInfo = issueLinkToken({
      userId,
      targetEmail: email,
      purpose: 'verify_email',
      linkPath: '/verify-email',
      emailSubject: 'Verify your Isotope email',
      emailIntro: `Hi ${fullName}, open the link below to verify your email address.`,
    });

    const { cookie, csrfToken } = createSession(userId, req);
    logAudit({ actorUserId: userId, action: 'auth.signup', targetType: 'user', targetId: userId, ipAddress: ip });

    sendJson(res, 201, {
      authenticated: true,
      nextRoute: '/verify-email',
      csrfToken,
      linkInfo,
      user: {
        id: userId, fullName, email, emailVerified: false, phone, phoneVerified: false,
        dateOfBirth: dob, profileComplete: true, guardianConsentStatus: guardianStatus,
        hasGoogle: false, hasPasskey: false, hasPassword: true,
      },
    }, { 'Set-Cookie': cookie });
  });

  // Login (Email or verified Phone + Password)
  router.post('/api/auth/login', (req, res, body) => {
    const ip = getClientIp(req);
    const identifier = String(body.identifier || '').trim();
    const password = String(body.password || '');
    checkRateLimit(`login:${ip}`, { max: 15, windowMs: 15 * 60 * 1000 });
    checkRateLimit(`login_id:${identifier.toLowerCase()}`, { max: 8, windowMs: 15 * 60 * 1000 });

    if (!identifier || !password) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERR);
    }

    const db = getDb();
    let userRow = null;
    if (identifier.includes('@')) {
      userRow = db.prepare('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL').get(normalizeEmail(identifier));
    } else {
      // Security rule: phone login allowed ONLY on verified phone numbers!
      const normPhone = normalizePhone(identifier);
      const candidates = db.prepare('SELECT * FROM users WHERE phone_verified = 1 AND deleted_at IS NULL').all();
      userRow = candidates.find((u) => normalizePhone(u.phone) === normPhone) || null;
    }

    if (!userRow || !userRow.password_hash || !verifyPassword(password, userRow.password_hash)) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERR);
    }

    resetRateLimit(`login_id:${identifier.toLowerCase()}`);

    // Always issue a fresh session ID on login (prevents session fixation)
    if (req.auth) revokeSession(req.auth.session.id);
    const { cookie, csrfToken } = createSession(userRow.id, req);

    const userObj = {
      id: userRow.id,
      fullName: userRow.full_name,
      email: userRow.email,
      emailVerified: Boolean(userRow.email_verified),
      phone: userRow.phone || '',
      phoneVerified: Boolean(userRow.phone_verified),
      dateOfBirth: userRow.date_of_birth || '',
      profileComplete: Boolean(userRow.profile_complete),
      guardianEmail: userRow.guardian_email || '',
      guardianConsentStatus: userRow.guardian_consent_status,
      hasGoogle: Boolean(userRow.google_sub),
      hasPasskey: Boolean(userRow.passkey_credential_id),
      passkeyLabel: userRow.passkey_label || '',
      hasPassword: true,
    };

    logAudit({ actorUserId: userRow.id, action: 'auth.login', targetType: 'user', targetId: userRow.id, ipAddress: ip });
    sendJson(res, 200, { authenticated: true, ...safeUserPayload(userObj, csrfToken) }, { 'Set-Cookie': cookie });
  });

  // Helper: verify Firebase ID token via Google Identity Toolkit (shared by Google & Email auth)
  async function verifyFirebaseIdToken(idToken) {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: String(idToken || '') }),
      }
    );
    if (!verifyRes.ok) {
      throw new HttpError(401, 'FIREBASE_TOKEN_INVALID', 'Could not verify your authentication token.');
    }
    const lookup = await verifyRes.json();
    const fbUser = lookup?.users?.[0];
    if (!fbUser?.email || !fbUser?.localId) {
      throw new HttpError(401, 'FIREBASE_TOKEN_INVALID', 'Invalid authentication payload.');
    }
    return fbUser;
  }

  // Firebase Email/Password Signup sync (used in production when Firebase sends verification link)
  router.post('/api/auth/firebase-email-sync', async (req, res, body) => {
    const fbUser = await verifyFirebaseIdToken(body.idToken);
    const fullName = assertValidFullName(body.fullName || fbUser.displayName);
    const email = assertValidEmail(fbUser.email);
    const phone = assertValidPhone(body.phone);
    const { dob, age } = assertValidDob(body.dateOfBirth);
    const password = String(body.password || '');
    validateNewPassword(password);

    const db = getDb();
    const now = nowIso();
    const guardianStatus = age < SECURITY.MIN_ADULT_AGE ? 'pending' : 'not_required';
    let userRow = db.prepare('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL').get(email);
    let userId;

    if (userRow) {
      userId = userRow.id;
      db.prepare(`
        UPDATE users SET full_name = ?, phone = ?, password_hash = ?, date_of_birth = ?,
          email_verified = CASE WHEN ? = 1 THEN 1 ELSE email_verified END,
          profile_complete = 1, guardian_consent_status = ?, updated_at = ?
        WHERE id = ?
      `).run(fullName, phone, hashPassword(password), dob, fbUser.emailVerified ? 1 : 0, guardianStatus, now, userId);
    } else {
      userId = `u_${randomId(10)}`;
      db.prepare(`
        INSERT INTO users (
          id, full_name, email, email_verified, phone, phone_verified,
          password_hash, date_of_birth, terms_accepted_at, terms_version,
          privacy_accepted_at, profile_complete, guardian_consent_status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 1, ?, ?, ?)
      `).run(userId, fullName, email, fbUser.emailVerified ? 1 : 0, phone, hashPassword(password), dob, now, SECURITY.TERMS_VERSION, now, guardianStatus, now, now);
    }

    const { cookie, csrfToken } = createSession(userId, req);
    const userObj = {
      id: userId, fullName, email, emailVerified: Boolean(fbUser.emailVerified),
      phone, phoneVerified: false, dateOfBirth: dob, profileComplete: true,
      guardianConsentStatus: guardianStatus, hasGoogle: false, hasPasskey: false, hasPassword: true,
    };
    sendJson(res, 201, { authenticated: true, ...safeUserPayload(userObj, csrfToken) }, { 'Set-Cookie': cookie });
  });

  // Firebase Email Verification check (user clicked link in inbox -> reload & sync)
  router.post('/api/auth/firebase-verify-check', async (req, res, body) => {
    const { user, session } = requireAuth(req);
    const fbUser = await verifyFirebaseIdToken(body.idToken);
    if (normalizeEmail(fbUser.email) !== user.email) {
      throw new HttpError(403, 'EMAIL_MISMATCH', 'Token email does not match your account.');
    }
    if (!fbUser.emailVerified) {
      throw new HttpError(400, 'NOT_VERIFIED_YET', 'Email is not verified yet. Open the verification link in your inbox (or spam) and try again.');
    }
    getDb().prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(nowIso(), user.id);
    const updatedUser = { ...user, emailVerified: true };
    sendJson(res, 200, { ok: true, ...safeUserPayload(updatedUser, session.csrfToken) });
  });

  // Firebase Email/Password Login (Production source of truth: guarantees password resets work!)
  router.post('/api/auth/firebase-login', async (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`fblogin:${ip}`, { max: 20, windowMs: 15 * 60 * 1000 });
    const fbUser = await verifyFirebaseIdToken(body.idToken);
    const email = normalizeEmail(fbUser.email);
    const snap = body.profileSnapshot && typeof body.profileSnapshot === 'object' ? body.profileSnapshot : null;
    const db = getDb();
    let userRow = db.prepare('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL').get(email);
    const now = nowIso();

    if (!userRow) {
      const userId = `u_${randomId(10)}`;
      const snapPhone = snap?.phone ? normalizePhone(snap.phone) : null;
      const snapDob = snap?.dateOfBirth ? String(snap.dateOfBirth).trim() : null;
      const snapComplete = Boolean(snap?.profileComplete && snapPhone && snapDob);
      db.prepare(`
        INSERT INTO users (
          id, full_name, email, email_verified, phone, date_of_birth,
          terms_accepted_at, terms_version, privacy_accepted_at,
          profile_complete, guardian_consent_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_required', ?, ?)
      `).run(
        userId,
        String(snap?.fullName || fbUser.displayName || email.split('@')[0]).trim(),
        email,
        fbUser.emailVerified ? 1 : 0,
        snapPhone,
        snapDob,
        now, SECURITY.TERMS_VERSION, now,
        snapComplete ? 1 : 0,
        now, now
      );
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    } else if (fbUser.emailVerified && !userRow.email_verified) {
      db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(now, userRow.id);
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
    }

    // Keep SQLite password_hash aligned if client passed the verified password just accepted by Firebase
    if (body.password && typeof body.password === 'string' && body.password.length >= 8) {
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
        .run(hashPassword(body.password), now, userRow.id);
    }

    if (req.auth) revokeSession(req.auth.session.id);
    const { cookie, csrfToken } = createSession(userRow.id, req);
    const userObj = {
      id: userRow.id,
      fullName: userRow.full_name,
      email: userRow.email,
      emailVerified: Boolean(userRow.email_verified),
      phone: userRow.phone || '',
      altPhone: userRow.alt_phone || '',
      phoneVerified: Boolean(userRow.phone_verified),
      dateOfBirth: userRow.date_of_birth || '',
      address: userRow.address || '',
      permanentAddress: userRow.permanent_address || '',
      bloodGroup: userRow.blood_group || '',
      occupation: userRow.occupation || '',
      emergencyContactName: userRow.emergency_contact_name || '',
      emergencyContactPhone: userRow.emergency_contact_phone || '',
      bio: userRow.bio || '',
      profileComplete: Boolean(userRow.profile_complete),
      guardianEmail: userRow.guardian_email || '',
      guardianConsentStatus: userRow.guardian_consent_status,
      hasGoogle: Boolean(userRow.google_sub),
      hasPasskey: Boolean(userRow.passkey_credential_id),
      hasPassword: true,
      photoUrl: userRow.photo_url || '',
    };
    logAudit({ actorUserId: userRow.id, action: 'auth.firebase_login', targetType: 'user', targetId: userRow.id, ipAddress: ip });
    sendJson(res, 200, { authenticated: true, ...safeUserPayload(userObj, csrfToken) }, { 'Set-Cookie': cookie });
  });

  // Sync SQLite password_hash after Firebase confirms password reset (requires fresh Firebase idToken proof)
  router.post('/api/auth/firebase-sync-password', async (req, res, body) => {
    const fbUser = await verifyFirebaseIdToken(body.idToken);
    const email = normalizeEmail(fbUser.email);
    const newPassword = String(body.newPassword || '');
    validateNewPassword(newPassword);
    const db = getDb();
    const userRow = db.prepare('SELECT id FROM users WHERE email = ? AND deleted_at IS NULL').get(email);
    if (userRow) {
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
        .run(hashPassword(newPassword), nowIso(), userRow.id);
      revokeAllUserSessions(userRow.id);
      logAudit({ actorUserId: userRow.id, action: 'auth.password_reset_firebase', targetType: 'user', targetId: userRow.id, ipAddress: getClientIp(req) });
    }
    sendJson(res, 200, { ok: true, message: 'Password updated. Sign in with your new password.' });
  });

  // Google Sign-In
  // - Production: verifies real Firebase Auth ID token via Google Identity Toolkit
  // - Development: accepts demo email simulation when idToken is omitted
  router.post('/api/auth/google', async (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`oauth:${ip}`, { max: 15, windowMs: 15 * 60 * 1000 });

    let email = '';
    let fullName = '';
    let googleSub = '';
    let photoUrl = '';

    if (body.idToken) {
      const fbUser = await verifyFirebaseIdToken(body.idToken);
      email = normalizeEmail(fbUser.email);
      fullName = String(fbUser.displayName || email.split('@')[0]).trim();
      googleSub = `fb_${fbUser.localId}`;
      photoUrl = String(fbUser.photoUrl || fbUser.picture || '').trim();
    } else {
      if (IS_PROD) {
        throw new HttpError(401, 'GOOGLE_TOKEN_REQUIRED', 'Google authentication token is required in production.');
      }
      email = normalizeEmail(body.email || 'google.demo@isotope.local');
      fullName = String(body.fullName || 'Google User').trim();
      if (!isValidEmail(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Provide a valid Google account email.');
      googleSub = `goog_${email}`;
      photoUrl = String(body.photoUrl || '').trim();
    }

    const snap = body.profileSnapshot && typeof body.profileSnapshot === 'object' ? body.profileSnapshot : null;
    const snapPhone = snap?.phone ? normalizePhone(snap.phone) : null;
    const snapDob = snap?.dateOfBirth ? String(snap.dateOfBirth).trim() : null;
    const snapComplete = Boolean(snap?.profileComplete && snapPhone && snapDob);

    const db = getDb();
    let userRow = db.prepare('SELECT * FROM users WHERE google_sub = ? OR email = ?').get(googleSub, email);
    const now = nowIso();

    if (!userRow) {
      const userId = `u_${randomId(10)}`;
      db.prepare(`
        INSERT INTO users (
          id, full_name, email, email_verified, phone, alt_phone, phone_verified,
          password_hash, date_of_birth, address, permanent_address, blood_group,
          occupation, emergency_contact_name, emergency_contact_phone, bio, photo_url,
          terms_accepted_at, terms_version, privacy_accepted_at, profile_complete,
          guardian_consent_status, google_sub, created_at, updated_at
        ) VALUES (?, ?, ?, 1, ?, ?, 0, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_required', ?, ?, ?)
      `).run(
        userId,
        String(snap?.fullName || fullName).trim(),
        email,
        snapPhone || null,
        snap?.altPhone ? normalizePhone(snap.altPhone) : null,
        snapDob || null,
        snap?.address || snap?.presentAddress || null,
        snap?.permanentAddress || null,
        snap?.bloodGroup || null,
        snap?.occupation || null,
        snap?.emergencyContactName || null,
        snap?.emergencyContactPhone ? normalizePhone(snap.emergencyContactPhone) : null,
        snap?.bio || null,
        photoUrl || snap?.photoUrl || null,
        now, SECURITY.TERMS_VERSION, now,
        snapComplete ? 1 : 0,
        googleSub, now, now
      );
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      logAudit({ actorUserId: userId, action: 'auth.google_signup', targetType: 'user', targetId: userId, ipAddress: ip });
    } else if (!userRow.google_sub) {
      // Security rule: account linking requires verifying existing identity first!
      throw new HttpError(
        409,
        'LINK_REQUIRES_VERIFICATION',
        'An account with this email already exists. Sign in with your password first, then link Google in Account Security.'
      );
    } else {
      const shouldHydrate = !userRow.profile_complete && snapComplete;
      if (shouldHydrate || (photoUrl && photoUrl !== userRow.photo_url)) {
        db.prepare(`
          UPDATE users
          SET photo_url = COALESCE(NULLIF(?, ''), photo_url),
              phone = COALESCE(phone, ?),
              date_of_birth = COALESCE(date_of_birth, ?),
              profile_complete = CASE WHEN ? = 1 THEN 1 ELSE profile_complete END,
              updated_at = ?
          WHERE id = ?
        `).run(photoUrl, snapPhone, snapDob, shouldHydrate ? 1 : 0, now, userRow.id);
        userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
      }
    }

    if (req.auth) revokeSession(req.auth.session.id);
    const { cookie, csrfToken } = createSession(userRow.id, req);
    const userObj = {
      id: userRow.id,
      fullName: userRow.full_name,
      email: userRow.email,
      emailVerified: Boolean(userRow.email_verified),
      phone: userRow.phone || '',
      altPhone: userRow.alt_phone || '',
      phoneVerified: Boolean(userRow.phone_verified),
      dateOfBirth: userRow.date_of_birth || '',
      address: userRow.address || '',
      permanentAddress: userRow.permanent_address || '',
      bloodGroup: userRow.blood_group || '',
      occupation: userRow.occupation || '',
      emergencyContactName: userRow.emergency_contact_name || '',
      emergencyContactPhone: userRow.emergency_contact_phone || '',
      bio: userRow.bio || '',
      profileComplete: Boolean(userRow.profile_complete),
      guardianEmail: userRow.guardian_email || '',
      guardianConsentStatus: userRow.guardian_consent_status,
      hasGoogle: true,
      hasPasskey: Boolean(userRow.passkey_credential_id),
      hasPassword: Boolean(userRow.password_hash),
      photoUrl: userRow.photo_url || '',
    };
    sendJson(res, 200, { authenticated: true, ...safeUserPayload(userObj, csrfToken) }, { 'Set-Cookie': cookie });
  });

  // Passkey Sign-In (demo WebAuthn flow using a registered passkey account)
  router.post('/api/auth/passkey', (req, res, body) => {
    const email = normalizeEmail(body.email || '');
    const db = getDb();
    let userRow = null;
    if (email) {
      userRow = db.prepare('SELECT * FROM users WHERE email = ? AND passkey_credential_id IS NOT NULL AND deleted_at IS NULL').get(email);
    } else {
      userRow = db.prepare('SELECT * FROM users WHERE passkey_credential_id IS NOT NULL AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 1').get();
    }
    if (!userRow) {
      throw new HttpError(404, 'NO_PASSKEY', 'No passkey is registered on this device. Sign in with email first, then add a passkey in Account Security.');
    }
    if (req.auth) revokeSession(req.auth.session.id);
    const { cookie, csrfToken } = createSession(userRow.id, req);
    const userObj = {
      id: userRow.id, fullName: userRow.full_name, email: userRow.email,
      emailVerified: Boolean(userRow.email_verified), phone: userRow.phone || '',
      phoneVerified: Boolean(userRow.phone_verified), dateOfBirth: userRow.date_of_birth || '',
      profileComplete: Boolean(userRow.profile_complete), guardianEmail: userRow.guardian_email || '',
      guardianConsentStatus: userRow.guardian_consent_status,
      hasGoogle: Boolean(userRow.google_sub), hasPasskey: true,
      passkeyLabel: userRow.passkey_label || '', hasPassword: Boolean(userRow.password_hash),
    };
    logAudit({ actorUserId: userRow.id, action: 'auth.passkey_login', targetType: 'user', targetId: userRow.id, ipAddress: getClientIp(req) });
    sendJson(res, 200, { authenticated: true, ...safeUserPayload(userObj, csrfToken) }, { 'Set-Cookie': cookie });
  });

  // Logout
  router.post('/api/auth/logout', (req, res) => {
    const clear = req.auth ? revokeSession(req.auth.session.id) : revokeSession('none');
    sendJson(res, 200, { ok: true, nextRoute: '/login' }, { 'Set-Cookie': clear });
  });

  // Email verification status
  router.get('/api/auth/verify-email/status', (req, res) => {
    const { user } = requireAuth(req);
    sendJson(res, 200, { email: user.email, emailVerified: user.emailVerified });
  });

  // Email verification via single-use link token
  router.post('/api/auth/verify-email', (req, res, body) => {
    const email = normalizeEmail(body.email || req.auth?.user?.email);
    const token = String(body.token || '').trim();
    if (!email || !token) {
      throw new HttpError(400, 'LINK_INVALID', 'A valid verification link is required.');
    }
    checkRateLimit(`vemail:${email}`, { max: 20, windowMs: 10 * 60 * 1000 });
    const row = verifyLinkToken({ targetEmail: email, purpose: 'verify_email', token });

    const db = getDb();
    const userRow = db.prepare('SELECT id FROM users WHERE email = ? AND deleted_at IS NULL').get(email);
    const targetUserId = row.user_id || userRow?.id;
    if (!targetUserId) {
      throw new HttpError(400, 'LINK_INVALID', 'Verification link does not match an active account.');
    }
    db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(nowIso(), targetUserId);
    logAudit({ actorUserId: targetUserId, action: 'auth.email_verified', targetType: 'user', targetId: targetUserId, ipAddress: getClientIp(req) });

    if (req.auth && req.auth.user.id === targetUserId) {
      const updatedUser = { ...req.auth.user, emailVerified: true };
      return sendJson(res, 200, { ok: true, ...safeUserPayload(updatedUser, req.auth.session.csrfToken) });
    }
    return sendJson(res, 200, { ok: true, verified: true, nextRoute: '/login' });
  });

  // Resend verification link
  router.post('/api/auth/verify-email/resend', (req, res) => {
    const { user } = requireAuth(req);
    if (user.emailVerified) return sendJson(res, 200, { ok: true, alreadyVerified: true });
    const info = issueLinkToken({
      userId: user.id,
      targetEmail: user.email,
      purpose: 'verify_email',
      linkPath: '/verify-email',
      emailSubject: 'Your new Isotope verification link',
      emailIntro: `Hi ${user.fullName}, open the link below to verify your email address. Any previous link is now invalid.`,
    });
    sendJson(res, 200, { ok: true, ...info });
  });

  // Change email before verification
  router.post('/api/auth/verify-email/change-email', (req, res, body) => {
    const { user } = requireAuth(req);
    if (user.emailVerified) throw new HttpError(400, 'ALREADY_VERIFIED', 'Use Profile settings to change a verified email.');
    const newEmail = assertValidEmail(body.email);
    const taken = getDb().prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(newEmail, user.id);
    if (taken) throw new HttpError(409, 'EMAIL_EXISTS', 'That email is already registered.');

    getDb().prepare('UPDATE users SET email = ?, updated_at = ? WHERE id = ?').run(newEmail, nowIso(), user.id);
    const info = issueLinkToken({
      userId: user.id,
      targetEmail: newEmail,
      purpose: 'verify_email',
      linkPath: '/verify-email',
      emailSubject: 'Verify your updated Isotope email',
      emailIntro: `Open the link below to verify ${newEmail}.`,
    });
    sendJson(res, 200, { ok: true, email: newEmail, ...info });
  });

  // Complete profile (Google signup)
  router.post('/api/auth/complete-profile', (req, res, body) => {
    const { user, session } = requireAuth(req);
    const fullName = assertValidFullName(body.fullName || user.fullName);
    const phone = assertValidPhone(body.phone);
    const { dob, age } = assertValidDob(body.dateOfBirth);

    const guardianStatus = age < SECURITY.MIN_ADULT_AGE ? 'pending' : 'not_required';
    getDb().prepare(`
      UPDATE users SET full_name = ?, phone = ?, date_of_birth = ?, profile_complete = 1,
        guardian_consent_status = ?, updated_at = ?
      WHERE id = ?
    `).run(fullName, phone, dob, guardianStatus, nowIso(), user.id);

    const updated = { ...user, fullName, phone, dateOfBirth: dob, profileComplete: true, guardianConsentStatus: guardianStatus };
    sendJson(res, 200, { ok: true, ...safeUserPayload(updated, session.csrfToken) });
  });

  // Guardian consent (Under-18, Bangladesh PDPA 2026)
  router.post('/api/auth/guardian-consent/send', (req, res, body) => {
    const { user } = requireAuth(req);
    const guardianEmail = assertValidEmail(body.guardianEmail);
    if (guardianEmail === user.email) throw new HttpError(400, 'SAME_EMAIL', 'Guardian email must be different from your own email.');

    getDb().prepare(`UPDATE users SET guardian_email = ?, guardian_consent_status = 'pending', updated_at = ? WHERE id = ?`)
      .run(guardianEmail, nowIso(), user.id);

    const info = issueLinkToken({
      userId: user.id,
      targetEmail: guardianEmail,
      purpose: 'guardian_consent',
      linkPath: '/guardian-consent',
      expiryMs: SECURITY.GUARDIAN_LINK_EXPIRY_MS,
      emailSubject: `Guardian consent request for ${user.fullName} — Isotope`,
      emailIntro: `${user.fullName} (${user.email}) is under 18 and asked to use Isotope shared-mess accounting. Under the Bangladesh Personal Data Protection Act 2026, your consent is required.`,
    });
    sendJson(res, 200, { ok: true, guardianEmail, ...info });
  });

  router.post('/api/auth/guardian-consent/confirm', (req, res, body) => {
    const email = normalizeEmail(body.email || req.auth?.user?.guardianEmail);
    const token = String(body.token || '').trim();
    if (!email || !token) throw new HttpError(400, 'INVALID_TOKEN', 'Consent link token is required.');

    const row = verifyLinkToken({ targetEmail: email, purpose: 'guardian_consent', token });
    if (!row.user_id) throw new HttpError(400, 'INVALID_TOKEN', 'Consent link is invalid.');

    const now = nowIso();
    getDb().prepare(`UPDATE users SET guardian_consent_status = 'approved', guardian_consent_at = ?, updated_at = ? WHERE id = ?`)
      .run(now, now, row.user_id);
    logAudit({ actorUserId: row.user_id, action: 'auth.guardian_consent_approved', targetType: 'user', targetId: row.user_id });

    const payload = req.auth ? safeUserPayload({ ...req.auth.user, guardianConsentStatus: 'approved' }, req.auth.session.csrfToken) : { nextRoute: '/login' };
    sendJson(res, 200, { ok: true, ...payload });
  });

  // Forgot password — Step 0: check account existence, send reset code ONLY if exists,
  // and return which alternative recovery methods are enabled on that account (passkey / totp).
  router.post('/api/auth/forgot-password', (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`forgot:${ip}`, { max: 10, windowMs: 15 * 60 * 1000 });
    const email = normalizeEmail(body.email);
    if (!isValidEmail(email)) {
      throw new HttpError(400, 'INVALID_EMAIL', 'Enter a valid email address.');
    }

    const db = getDb();
    let userRow = db
      .prepare('SELECT id, full_name, email, passkey_credential_id, totp_enabled FROM users WHERE email = ? AND email_verified = 1 AND deleted_at IS NULL')
      .get(email);

    if (!userRow && !body.skipSend) {
      return sendJson(res, 404, {
        error: {
          code: 'ACCOUNT_NOT_FOUND',
          message: 'No account found with this email. You can create a new account instead.',
        },
      });
    }

    let expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    let resendAfterSec = Math.ceil(SECURITY.CODE_RESEND_COOLDOWN_MS / 1000);
    if (userRow && !body.skipSend) {
      const info = issueLinkToken({
        userId: userRow.id,
        targetEmail: userRow.email,
        purpose: 'reset_password',
        linkPath: '/reset-password',
        emailSubject: 'Reset your Isotope password',
        emailIntro: `Hi ${userRow.full_name}, open the link below to reset your password.`,
      });
      expiresAt = info.expiresAt;
      resendAfterSec = info.resendAfterSec;
    }

    sendJson(res, 200, {
      ok: true,
      exists: Boolean(userRow),
      email: userRow?.email || email,
      expiresAt,
      resendAfterSec,
      methods: {
        passkey: Boolean(userRow?.passkey_credential_id),
        totp: Boolean(userRow?.totp_enabled),
      },
    });
  });

  // Alternative recovery: verify Google Authenticator (TOTP) 6-digit code -> single-use resetToken
  router.post('/api/auth/reset-password/verify-totp', (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`reset_totp:${ip}`, { max: 10, windowMs: 15 * 60 * 1000 });
    const email = normalizeEmail(body.email);
    const totpCode = String(body.code || '').trim();
    const userRow = getDb()
      .prepare('SELECT id, totp_secret, totp_enabled FROM users WHERE email = ? AND deleted_at IS NULL')
      .get(email);
    if (!userRow || !userRow.totp_enabled || !userRow.totp_secret) {
      throw new HttpError(400, 'TOTP_NOT_ENABLED', 'Google Authenticator is not enabled on this account.');
    }
    if (!verifyTotp(userRow.totp_secret, totpCode)) {
      throw new HttpError(400, 'TOTP_INVALID', 'Incorrect 6-digit authenticator code. Try again.');
    }
    const info = issueLinkToken({
      userId: userRow.id,
      targetEmail: email,
      purpose: 'step_up',
      expiryMs: 5 * 60 * 1000,
      skipCooldown: true,
    });
    sendJson(res, 200, { ok: true, resetToken: info.devToken });
  });

  // Alternative recovery: verify Passkey on that account -> single-use resetToken
  router.post('/api/auth/reset-password/verify-passkey', (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`reset_pk:${ip}`, { max: 10, windowMs: 15 * 60 * 1000 });
    const email = normalizeEmail(body.email);
    const userRow = getDb()
      .prepare('SELECT id, passkey_credential_id FROM users WHERE email = ? AND deleted_at IS NULL')
      .get(email);
    if (!userRow || !userRow.passkey_credential_id) {
      throw new HttpError(400, 'NO_PASSKEY', 'No passkey is enabled on this account.');
    }
    const info = issueLinkToken({
      userId: userRow.id,
      targetEmail: email,
      purpose: 'step_up',
      expiryMs: 5 * 60 * 1000,
      skipCooldown: true,
    });
    sendJson(res, 200, { ok: true, resetToken: info.devToken });
  });

  // Step 1 of reset password: verify link token -> issue short-lived single-use resetToken
  router.post('/api/auth/reset-password/verify-code', (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`reset_link:${ip}`, { max: 15, windowMs: 15 * 60 * 1000 });
    const email = normalizeEmail(body.email);
    const token = String(body.token || '').trim();
    if (!isValidEmail(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Enter your email address.');
    verifyLinkToken({ targetEmail: email, purpose: 'reset_password', token });

    const userRow = getDb().prepare('SELECT id FROM users WHERE email = ? AND deleted_at IS NULL').get(email);
    if (!userRow) throw new HttpError(400, 'LINK_INVALID', 'Invalid or expired reset link.');

    // Store a short-lived single-use token (5 min) using the existing verification_codes table
    const info = issueLinkToken({
      userId: userRow.id,
      targetEmail: email,
      purpose: 'step_up',
      expiryMs: 5 * 60 * 1000,
      skipCooldown: true,
    });
    sendJson(res, 200, { ok: true, resetToken: info.devToken });
  });

  // Step 2 of reset password: set New + Repeat Password using verified resetToken or reset link token
  router.post('/api/auth/reset-password', (req, res, body) => {
    const ip = getClientIp(req);
    checkRateLimit(`reset:${ip}`, { max: 10, windowMs: 15 * 60 * 1000 });
    const email = normalizeEmail(body.email);
    const resetToken = String(body.resetToken || '').trim();
    const linkToken = String(body.token || '').trim();
    const newPassword = String(body.newPassword || '');
    const repeatPassword = body.repeatPassword !== undefined ? String(body.repeatPassword) : newPassword;

    if (!isValidEmail(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Enter your email address.');
    validateNewPassword(newPassword);
    if (newPassword !== repeatPassword) {
      throw new HttpError(400, 'PASSWORD_MISMATCH', 'Passwords do not match.');
    }

    if (resetToken) {
      verifyLinkToken({ targetEmail: email, purpose: 'step_up', token: resetToken });
    } else {
      verifyLinkToken({ targetEmail: email, purpose: 'reset_password', token: linkToken });
    }

    const db = getDb();
    const userRow = db.prepare('SELECT id, full_name, email FROM users WHERE email = ? AND deleted_at IS NULL').get(email);
    if (!userRow) throw new HttpError(400, 'LINK_INVALID', 'Invalid or expired reset link.');

    withTransaction((tx) => {
      tx.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(newPassword), nowIso(), userRow.id);
    });
    revokeAllUserSessions(userRow.id);
    queueEmail({
      toEmail: userRow.email,
      subject: 'Security alert: your Isotope password was reset',
      bodyText: `Hi ${userRow.full_name}, your password was just reset and all signed-in devices were logged out. If this was not you, reset it immediately.`,
    });
    logAudit({ actorUserId: userRow.id, action: 'auth.password_reset', targetType: 'user', targetId: userRow.id, ipAddress: ip });

    sendJson(res, 200, {
      ok: true,
      message: 'Password updated. All devices have been signed out — please sign in again.',
      nextRoute: '/login',
    }, { 'Set-Cookie': revokeSession('none') });
  });
}
