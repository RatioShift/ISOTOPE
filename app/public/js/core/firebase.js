/* Isotope Firebase Web SDK Configuration (isotope-mess)
 * Lazy-initialized for browser auth/analytics/Firestore integration.
 * Note: Firebase Web API keys are public client identifiers; security is enforced
 * by firestore.rules and Firebase Auth authorized domains.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBfhHm2mK2HK8WT7_BC_FXWQfa2iLzgvKM',
  authDomain: 'isotope-mess.firebaseapp.com',
  projectId: 'isotope-mess',
  storageBucket: 'isotope-mess.firebasestorage.app',
  messagingSenderId: '807993520051',
  appId: '1:807993520051:web:733ce3930d646eae15a5c6',
  measurementId: 'G-HNX313TTP0',
};

let firebaseAppPromise = null;

export async function getFirebaseClients() {
  if (firebaseAppPromise) return firebaseAppPromise;
  firebaseAppPromise = (async () => {
    const [
      { initializeApp },
      {
        getAuth, GoogleAuthProvider, signInWithPopup,
        createUserWithEmailAndPassword, signInWithEmailAndPassword,
        sendEmailVerification, sendPasswordResetEmail, updateProfile,
        verifyPasswordResetCode, confirmPasswordReset, applyActionCode, signOut,
      },
      { getFirestore, doc, getDoc, setDoc, serverTimestamp },
    ] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js'),
    ]);
    const app = initializeApp(FIREBASE_CONFIG);
    const auth = getAuth(app);
    const db = getFirestore(app);
    return {
      app, auth, db, GoogleAuthProvider, signInWithPopup,
      createUserWithEmailAndPassword, signInWithEmailAndPassword,
      sendEmailVerification, sendPasswordResetEmail, updateProfile,
      verifyPasswordResetCode, confirmPasswordReset, applyActionCode, signOut,
      doc, getDoc, setDoc, serverTimestamp,
    };
  })();
  return firebaseAppPromise;
}

/* DRY helper: attach continue URL so Firebase redirects back into Isotope automatically */
async function sendWithContinueUrl(sendFn, continuePath) {
  const actionCodeSettings = {
    url: `${window.location.origin}${continuePath}`,
    handleCodeInApp: false,
  };
  try {
    await sendFn(actionCodeSettings);
  } catch (err) {
    if (err?.code === 'auth/unauthorized-continue-uri' || err?.code === 'auth/invalid-continue-uri') {
      await sendFn();
    } else {
      throw err;
    }
  }
}

export async function signUpWithFirebaseEmail(email, password, fullName) {
  const { auth, createUserWithEmailAndPassword, sendEmailVerification, updateProfile } = await getFirebaseClients();
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (fullName) {
    await updateProfile(cred.user, { displayName: fullName }).catch(() => {});
  }
  await sendWithContinueUrl((opts) => sendEmailVerification(cred.user, opts), '/hub?verified=1');
  const idToken = await cred.user.getIdToken();
  return { idToken, uid: cred.user.uid, emailVerified: cred.user.emailVerified };
}

export async function resendFirebaseVerificationEmail() {
  const { auth, sendEmailVerification } = await getFirebaseClients();
  if (!auth.currentUser) throw new Error('Please sign up or sign in again.');
  await sendWithContinueUrl((opts) => sendEmailVerification(auth.currentUser, opts), '/hub?verified=1');
}

export async function reloadAndGetFirebaseIdToken() {
  const { auth } = await getFirebaseClients();
  if (!auth.currentUser) throw new Error('Session expired. Please sign in again.');
  await auth.currentUser.reload();
  const idToken = await auth.currentUser.getIdToken(true);
  return { idToken, emailVerified: Boolean(auth.currentUser.emailVerified) };
}

export async function sendFirebasePasswordReset(email) {
  const { auth, sendPasswordResetEmail } = await getFirebaseClients();
  await sendWithContinueUrl((opts) => sendPasswordResetEmail(auth, email, opts), '/login?reset=success');
}

export async function signInWithFirebaseEmail(email, password) {
  const { auth, signInWithEmailAndPassword } = await getFirebaseClients();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await cred.user.getIdToken(true);
  return {
    idToken,
    uid: cred.user.uid,
    email: cred.user.email,
    displayName: cred.user.displayName || '',
    photoURL: cred.user.photoURL || '',
    emailVerified: Boolean(cred.user.emailVerified),
  };
}

export async function verifyFirebaseResetCode(oobCode) {
  const { auth, verifyPasswordResetCode } = await getFirebaseClients();
  return verifyPasswordResetCode(auth, oobCode);
}

export async function confirmFirebaseResetPassword(oobCode, newPassword, email) {
  const { auth, confirmPasswordReset, signInWithEmailAndPassword, signOut } = await getFirebaseClients();
  await confirmPasswordReset(auth, oobCode, newPassword);
  let idToken = null;
  if (email) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, newPassword);
      idToken = await cred.user.getIdToken(true);
      await signOut(auth).catch(() => {});
    } catch {
      // Non-fatal: Firebase password is already changed
    }
  }
  return { idToken };
}

export async function applyFirebaseEmailActionCode(oobCode) {
  const { auth, applyActionCode } = await getFirebaseClients();
  await applyActionCode(auth, oobCode);
}

export async function fetchUserFromFirestore(uid) {
  try {
    const { db, doc, getDoc } = await getFirebaseClients();
    if (!uid) return null;
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

export async function signInWithGooglePopup() {
  const { auth, GoogleAuthProvider, signInWithPopup } = await getFirebaseClients();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return {
    idToken,
    uid: cred.user.uid,
    email: cred.user.email,
    displayName: cred.user.displayName,
    photoURL: cred.user.photoURL || '',
  };
}

export async function syncUserToFirestore(user) {
  try {
    const { auth, db, doc, setDoc, serverTimestamp } = await getFirebaseClients();
    const fbUser = auth.currentUser;
    if (!fbUser || !user?.email) return;
    await setDoc(doc(db, 'users', fbUser.uid), {
      appUserId: user.id || null,
      fullName: user.fullName || fbUser.displayName || '',
      email: user.email,
      phone: user.phone || null,
      altPhone: user.altPhone || null,
      whatsappNumber: user.altPhone || null,
      dateOfBirth: user.dateOfBirth || null,
      bloodGroup: user.bloodGroup || null,
      occupation: user.occupation || null,
      address: user.address || null,
      presentAddress: user.address || null,
      permanentAddress: user.permanentAddress || null,
      emergencyContactName: user.emergencyContactName || null,
      emergencyContactPhone: user.emergencyContactPhone || null,
      bio: user.bio || null,
      photoUrl: user.photoUrl || fbUser.photoURL || null,
      profileComplete: Boolean(user.profileComplete),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch {
    // Non-blocking: never break primary flow if Firestore is offline
  }
}

export async function syncMessToFirestore(mess) {
  try {
    const { auth, db, doc, setDoc, serverTimestamp } = await getFirebaseClients();
    const fbUser = auth.currentUser;
    if (!fbUser || !mess?.id) return;
    await setDoc(doc(db, 'messes', mess.id), {
      name: mess.name,
      uniqueCode: mess.uniqueCode,
      createdBy: fbUser.uid,
      status: 'active',
      updatedAt: serverTimestamp(),
    }, { merge: true });
    await setDoc(doc(db, 'messes', mess.id, 'members', fbUser.uid), {
      role: 'manager',
      status: 'active',
      joinedAt: serverTimestamp(),
    }, { merge: true });
  } catch {
    // Non-blocking
  }
}
