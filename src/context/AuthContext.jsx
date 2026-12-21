import { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db, firebaseInitError } from "../firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authNotice, setAuthNotice] = useState("");
  const [loading, setLoading] = useState(() => Boolean(auth && !firebaseInitError));

  useEffect(() => {
    if (!auth || !db || firebaseInitError) {
      return;
    }

    let unsubProfile = null;
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 6000);

    const unsubAuth = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        clearTimeout(safetyTimer);
        if (unsubProfile) {
          unsubProfile();
          unsubProfile = null;
        }

        if (!firebaseUser) {
          setAuthUser(null);
          setUserProfile(null);
          setLoading(false);
          return;
        }

        const userRef = doc(db, "users", firebaseUser.uid);
        unsubProfile = onSnapshot(
          userRef,
          async (snap) => {
            if (snap.exists()) {
              setAuthNotice("");
              setAuthUser(firebaseUser);
              setUserProfile({ id: snap.id, ...snap.data() });
              setLoading(false);
            } else {
              // If users collection already has profiles, this user was deleted or unprovisioned -> revoke access
              let isFirstBootstrap = false;
              try {
                const existingUsers = await getDocs(
                  query(collection(db, "users"), limit(1))
                );
                isFirstBootstrap = existingUsers.empty;
              } catch {
                isFirstBootstrap = false;
              }

              if (isFirstBootstrap) {
                const newProfile = {
                  uid: firebaseUser.uid,
                  email: firebaseUser.email || "",
                  displayName:
                    firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Admin",
                  role: "admin",
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                };
                try {
                  await setDoc(userRef, newProfile);
                  setAuthUser(firebaseUser);
                  setUserProfile(newProfile);
                  setLoading(false);
                  return;
                } catch {
                  // fall through to sign-out notice
                }
              }

              setAuthNotice(
                "Your user profile has been removed or is not provisioned by an Admin."
              );
              setAuthUser(null);
              setUserProfile(null);
              setLoading(false);
              signOut(auth).catch(() => {});
            }
          },
          () => {
            setAuthNotice("Unable to verify your workspace profile. Please contact an Admin.");
            setAuthUser(null);
            setUserProfile(null);
            setLoading(false);
            signOut(auth).catch(() => {});
          }
        );
      },
      () => {
        clearTimeout(safetyTimer);
        setAuthUser(null);
        setUserProfile(null);
        setLoading(false);
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  async function login(email, password) {
    setAuthNotice("");
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  }

  async function logout() {
    setAuthNotice("");
    await signOut(auth);
  }

  const combinedUser = authUser
    ? {
        uid: authUser.uid,
        email: authUser.email,
        displayName: userProfile?.displayName || authUser.displayName || authUser.email,
        role: userProfile?.role || "staff",
      }
    : null;

  const isAdmin = (userProfile?.role || "staff") === "admin";

  return (
    <AuthContext.Provider
      value={{
        user: combinedUser,
        authUser,
        userProfile,
        authNotice,
        isAdmin,
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
