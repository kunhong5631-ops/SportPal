import type { User } from "@react-native-firebase/auth";
import {
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "@react-native-firebase/auth";
import {
  deleteField,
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
import { deleteMyAccount } from "../lib/account";
import {
  blockUser as blockUserInDb,
  subscribeToBlockedUsers,
  unblockUser as unblockUserInDb,
} from "../lib/moderation";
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
  /** Permanently deletes the account and its data, then signs out */
  deleteAccount: () => Promise<void>;
  /** People you've blocked: their games and messages are hidden from you */
  blockedUserIds: string[];
  blockUser: (uid: string) => Promise<void>;
  unblockUser: (uid: string) => Promise<void>;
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
  // While deleting, the profile vanishing is expected: don't re-create it
  const deletingAccount = useRef(false);
  // Keyed by uid, like the profile, so one user's block list never leaks to the next
  const [blockState, setBlockState] = useState<{ uid: string; ids: string[] } | null>(null);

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
          // Upgrade older profiles: add the search field, and remove the
          // email address that used to be stored where other users could read it
          const raw = snap.data();
          const fixes: Record<string, unknown> = {};
          if (!data.displayNameLower && data.displayName) {
            fixes.displayNameLower = data.displayName.toLowerCase();
          }
          if (raw && "email" in raw) fixes.email = deleteField();
          if (Object.keys(fixes).length > 0) updateDoc(ref, fixes).catch(() => {});
          return;
        }
        if (deletingAccount.current) return;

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

  useEffect(() => {
    if (!user) return;
    return subscribeToBlockedUsers(
      user.uid,
      (ids) => setBlockState({ uid: user.uid, ids }),
      (e) => {
        if (auth.currentUser) console.warn("Block list subscription failed", e);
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

  const deleteAccount = async () => {
    deletingAccount.current = true;
    try {
      await deleteMyAccount();
    } catch (e) {
      deletingAccount.current = false;
      throw e;
    }
    // The server already deleted the sign-in account; clear the local session
    await firebaseSignOut(auth).catch(() => {});
    deletingAccount.current = false;
  };

  const blockedUserIds = user && blockState?.uid === user.uid ? blockState.ids : [];

  const blockUser = async (uid: string) => {
    if (user && uid !== user.uid) await blockUserInDb(user.uid, uid);
  };

  const unblockUser = async (uid: string) => {
    if (user) await unblockUserInDb(user.uid, uid);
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
        deleteAccount,
        blockedUserIds,
        blockUser,
        unblockUser,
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
