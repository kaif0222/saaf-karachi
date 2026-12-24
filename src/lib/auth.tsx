import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { Role } from "./roles";

export interface UserProfile {
  uid: string;
  name: string;
  email?: string;
  role: Role;
  town?: string;
  uc?: string;
  area?: string;
  cleanups?: number;
  kgRemoved?: number;
  reports?: number;
  isGuest?: boolean;
}

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signUp: (p: { name: string; email: string; password: string; role: Role; town: string }) => Promise<void>;
  logIn: (email: string, password: string) => Promise<void>;
  logInWithGoogle: () => Promise<void>;
  continueAsGuest: (name: string, town: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  becomeVolunteer: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Turns Firebase error codes into plain English. */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code || "";
  if (code.includes("email-already-in-use")) return "That email already has an account. Log in instead.";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found"))
    return "Email or password is wrong.";
  if (code.includes("weak-password")) return "Password must be at least 6 characters.";
  if (code.includes("invalid-email")) return "That email address doesn't look right.";
  if (code.includes("popup-closed")) return "Google sign-in was closed before finishing.";
  if (code.includes("too-many-requests")) return "Too many attempts. Wait a minute and try again.";
  if (code.includes("network")) return "No internet connection.";
  return "Something went wrong. Please try again.";
}

async function ensureProfile(user: User, extra: Partial<UserProfile> = {}) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    if (Object.keys(extra).length) await updateDoc(ref, extra as Record<string, unknown>);
    return;
  }
  await setDoc(ref, {
    uid: user.uid,
    name: extra.name || user.displayName || "Volunteer",
    email: user.email || null,
    role: extra.role || "volunteer",
    town: extra.town || null,
    area: extra.town || null,
    cleanups: 0,
    kgRemoved: 0,
    reports: 0,
    isGuest: user.isAnonymous,
    createdAt: serverTimestamp(),
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubProfile: (() => void) | undefined;
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      unsubProfile?.();
      if (!u) {
        setProfile(null);
        setLoading(false);
        return;
      }
      unsubProfile = onSnapshot(
        doc(db, "users", u.uid),
        (snap) => {
          setProfile(snap.exists() ? ({ ...(snap.data() as UserProfile), uid: u.uid }) : null);
          setLoading(false);
        },
        () => setLoading(false)
      );
    });
    return () => {
      unsub();
      unsubProfile?.();
    };
  }, []);

  const value: AuthState = {
    user,
    profile,
    loading,
    async signUp({ name, email, password, role, town }) {
      // A guest upgrading keeps the same account (and points) by linking the email to it.
      let u: User;
      if (auth.currentUser?.isAnonymous) {
        const cred = await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password));
        u = cred.user;
      } else {
        u = (await createUserWithEmailAndPassword(auth, email, password)).user;
      }
      await updateProfile(u, { displayName: name });
      await ensureProfile(u, { name, role, town, isGuest: false, email });
    },
    async logIn(email, password) {
      const { user: u } = await signInWithEmailAndPassword(auth, email, password);
      await ensureProfile(u);
    },
    async logInWithGoogle() {
      const { user: u } = await signInWithPopup(auth, new GoogleAuthProvider());
      await ensureProfile(u);
    },
    async continueAsGuest(name, town) {
      const { user: u } = await signInAnonymously(auth);
      await updateProfile(u, { displayName: name });
      await ensureProfile(u, { name, role: "volunteer", town, isGuest: true });
    },
    async resetPassword(email) {
      await sendPasswordResetEmail(auth, email);
    },
    async becomeVolunteer() {
      if (!user) return;
      await updateDoc(doc(db, "users", user.uid), { role: "volunteer" });
    },
    async signOut() {
      await fbSignOut(auth);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
