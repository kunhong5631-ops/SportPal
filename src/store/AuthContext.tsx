import type { User } from "@react-native-firebase/auth";
import {
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "@react-native-firebase/auth";
import {
  doc,
  onSnapshot,
  runTransaction,
  updateDoc,
} from "@react-native-firebase/firestore";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { auth, firestore } from "../lib/firebase";
import { cacheUserProfile } from "../lib/users";
import { UserProfile } from "../types/user";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signUp: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AVATAR_COLORS = [
  "#208AEF",
  "#F97316",
  "#22C55E",
  "#EC4899",
  "#8B5CF6",
  "#0EA5E9",
  "#EAB308",
];

function newProfile(user: User, displayName: string): UserProfile {
  return {
    uid: user.uid,
    displayName,
    displayNameLower: displayName.toLowerCase(),
    email: user.email ?? "",
    favoriteSports: [],
    avatarType: "initials",
    avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    createdAt: new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  // Keyed by uid so a stale profile never shows for a different user
  const [profileState, setProfileState] = useState<{
    uid: string;
    profile: UserProfile | null;
  } | null>(null);
  // Name typed on the sign-up screen, used when the profile doc is created
  const pendingDisplayName = useRef<string | null>(null);

  useEffect(
    () =>
      onAuthStateChanged(auth, (firebaseUser) => {
        setUser(firebaseUser);
        setAuthReady(true);
      }),
    [],
  );

  useEffect(() => {
    if (!user) return;
    const ref = doc(firestore, "users", user.uid);

    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = { ...(snap.data() as UserProfile), uid: user.uid };
          cacheUserProfile(data);
          setProfileState({ uid: user.uid, profile: data });
          // Backfill for accounts created before search used this field
          if (!data.displayNameLower && data.displayName) {
            updateDoc(ref, {
              displayNameLower: data.displayName.toLowerCase(),
            }).catch(() => {});
          }
          return;
        }

        // No profile yet: brand-new sign-up, or a sign-up that was interrupted.
        // Only create it if it's truly missing on the server.
        const displayName =
          pendingDisplayName.current ||
          user.displayName ||
          user.email?.split("@")[0] ||
          "Player";
        runTransaction(firestore, async (tx) => {
          const latest = await tx.get(ref);
          if (!latest.exists()) tx.set(ref, newProfile(user, displayName));
        })
          .then(() => {
            pendingDisplayName.current = null;
          })
          .catch((e) => {
            console.warn("Could not create user profile", e);
            setProfileState({ uid: user.uid, profile: null });
          });
      },
      (e) => {
        console.warn("Profile subscription failed", e);
        setProfileState({ uid: user.uid, profile: null });
      },
    );
  }, [user]);

  const signUp = async (
    email: string,
    password: string,
    displayName: string,
  ) => {
    pendingDisplayName.current = displayName.trim();
    try {
      await createUserWithEmailAndPassword(auth, email, password);
    } catch (e) {
      pendingDisplayName.current = null;
      throw e;
    }
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;
    const data: Partial<UserProfile> = { ...updates };
    if (updates.displayName) {
      data.displayNameLower = updates.displayName.toLowerCase();
    }
    // The profile snapshot listener picks this up (immediately, via latency compensation)
    await updateDoc(doc(firestore, "users", user.uid), data);
  };

  const profileLoaded = !!user && profileState?.uid === user.uid;
  const profile = profileLoaded ? profileState.profile : null;
  const loading = !authReady || (!!user && !profileLoaded);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updateProfile,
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
