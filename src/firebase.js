import { getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, inMemoryPersistence } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    "AIzaSyCIbUkuG-YmTXM6nCUe8DKyWEksobpz0Aw",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    "stock-b0616.firebaseapp.com",
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    "https://stock-b0616-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || "stock-b0616",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    "stock-b0616.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "301355147936",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    "1:301355147936:web:8eae1421516247cdb8dfc5",
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-YES9X08Z0K",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app = null;
let auth = null;
let db = null;
let analytics = null;
let firebaseInitError = null;

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);

  // Force long-polling so mobile carriers / proxies never stall WebChannel writes
  try {
    db = initializeFirestore(app, {
      experimentalForceLongPolling: true,
    });
  } catch {
    db = getFirestore(app);
  }

  if (typeof window !== "undefined" && firebaseConfig.measurementId) {
    isSupported()
      .then((supported) => {
        if (supported && app) {
          analytics = getAnalytics(app);
        }
      })
      .catch(() => {});
  }
} catch (err) {
  firebaseInitError = err;
}

export function getSecondaryAuth() {
  const existing = getApps().find((a) => a.name === "admin-user-creator");
  const secondaryApp = existing || initializeApp(firebaseConfig, "admin-user-creator");
  try {
    return initializeAuth(secondaryApp, {
      persistence: inMemoryPersistence,
    });
  } catch {
    return getAuth(secondaryApp);
  }
}

export { app, auth, db, analytics, firebaseInitError };
