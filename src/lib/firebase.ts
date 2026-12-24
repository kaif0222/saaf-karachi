import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, onAuthStateChanged, type User } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Firebase web config is public by design (it identifies the project, it is not a secret).
// Values can be overridden with VITE_FIREBASE_* variables in .env.
const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyD9d4M08_50LoUJQBjb6aUrpoeMZ4GMlkg",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "gdp-event-rh62pg.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "gdp-event-rh62pg",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "gdp-event-rh62pg.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "218471525481",
  appId: env.VITE_FIREBASE_APP_ID || "1:218471525481:web:9232fde07616c450dec6f8",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

/** Signs the visitor in anonymously (no sign-up needed) and resolves with the user. */
export function ensureSignedIn(): Promise<User> {
  return new Promise((resolve, reject) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        unsub();
        resolve(user);
      }
    });
    signInAnonymously(auth).catch((err) => {
      unsub();
      reject(err);
    });
  });
}
