import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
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
              // Auto-create profile if user was created directly in Firebase Console
              let assignedRole = "staff";
              try {
                const existingUsers = await getDocs(query(collection(db, "users"), limit(1)));
                if (existingUsers.empty) assignedRole = "admin";
              } catch {
                // Fallback to staff if query is restricted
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
              role: "admin",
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

  async function register({ email, password, displayName, role }) {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = displayName?.trim() || email.split("@")[0];
    await updateProfile(cred.user, { displayName: cleanName });

    let assignedRole = role;
    if (!assignedRole) {
      try {
        const existingUsers = await getDocs(query(collection(db, "users"), limit(1)));
        assignedRole = existingUsers.empty ? "admin" : "staff";
      } catch {
        assignedRole = "staff";
      }
    }

    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      email: cred.user.email || email.trim(),
      displayName: cleanName,
      role: assignedRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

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
        register,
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
