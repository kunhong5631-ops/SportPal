import { Sport } from "./game";

export interface UserProfile {
  uid: string;
  displayName: string;
  displayNameLower?: string; // for case-insensitive teammate search
  // No email here: profiles are readable by every signed-in user, so the
  // address stays private in Firebase Auth (read it from the auth user).
  bio?: string;
  favoriteSports: Sport[];
  avatarType: "photo" | "preset" | "initials";
  photoURL?: string; // used when avatarType === 'photo'
  presetId?: string; // used when avatarType === 'preset'
  avatarColor?: string; // used when avatarType === 'initials'
  createdAt: string;
}
