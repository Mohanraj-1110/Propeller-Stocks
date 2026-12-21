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
  where,
} from "firebase/firestore";
import { auth, db, firebaseInitError } from "../firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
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

        setAuthUser(firebaseUser);

        if (!firebaseUser) {
          setUserProfile(null);
          setLoading(false);
          return;
        }

        const userRef = doc(db, "users", firebaseUser.uid);
        unsubProfile = onSnapshot(
          userRef,
          async (snap) => {
            if (snap.exists()) {
              setUserProfile({ id: snap.id, ...snap.data() });
              setLoading(false);
            } else {
              // Fallback if an Admin user was created directly in Firebase Console Authentication
              let assignedRole = "staff";
              try {
                const existingAdmins = await getDocs(
                  query(collection(db, "users"), where("role", "==", "admin"), limit(1))
                );
                if (existingAdmins.empty) assignedRole = "admin";
              } catch {
                // Restricted if rules block create
              }

              const newProfile = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || "",
                displayName:
                  firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Team Member",
                role: assignedRole,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              try {
                await setDoc(userRef, newProfile);
              } catch {
                setUserProfile(newProfile);
                setLoading(false);
              }
            }
          },
          () => {
            setUserProfile({
              uid: firebaseUser.uid,
              email: firebaseUser.email || "",
              displayName: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "User",
              role: "staff",
            });
            setLoading(false);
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
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  }

  async function logout() {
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
