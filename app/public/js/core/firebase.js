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
      { getAuth, GoogleAuthProvider, signInWithPopup },
      { getFirestore },
    ] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js'),
    ]);
    const app = initializeApp(FIREBASE_CONFIG);
    const auth = getAuth(app);
    const db = getFirestore(app);
    return { app, auth, db, GoogleAuthProvider, signInWithPopup };
  })();
  return firebaseAppPromise;
}

export async function signInWithGooglePopup() {
  const { auth, GoogleAuthProvider, signInWithPopup } = await getFirebaseClients();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return { idToken, email: cred.user.email, displayName: cred.user.displayName };
}
