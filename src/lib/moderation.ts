import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  setDoc,
} from "@react-native-firebase/firestore";
import { firestore } from "./firebase";

export const REPORT_REASONS = [
  "Spam",
  "Harassment or hate",
  "Inappropriate content",
  "Fake or misleading",
  "Safety concern",
  "Other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportTarget =
  | { type: "message"; gameId: string; messageId: string; userId: string; text: string }
  | { type: "user"; userId: string; name: string }
  | { type: "game"; gameId: string; userId: string; title: string }
  | { type: "tournament"; tournamentId: string; userId: string; title: string };

/**
 * Files a report for the developer to review in the Firebase console
 * (Firestore → reports). Reports can't be read back by any app user.
 * Message text is copied in so the evidence survives if it's later deleted.
 */
export async function submitReport(
  reporterId: string,
  target: ReportTarget,
  reason: ReportReason,
  details: string,
): Promise<void> {
  await addDoc(collection(firestore, "reports"), {
    reporterId,
    targetType: target.type,
    targetUserId: target.userId,
    target,
    reason,
    details: details.trim().slice(0, 500),
    status: "open",
    createdAt: new Date().toISOString(),
  });
}

// Each user's block list lives in blocks/{uid}, readable only by them,
// so nobody can see who has blocked them.
export function subscribeToBlockedUsers(
  uid: string,
  onChange: (blockedIds: string[]) => void,
  onError?: (e: Error) => void,
) {
  return onSnapshot(
    doc(firestore, "blocks", uid),
    (snap) => onChange((snap.exists() && snap.data()?.blockedUserIds) || []),
    onError,
  );
}

export async function blockUser(uid: string, blockedUid: string): Promise<void> {
  await setDoc(
    doc(firestore, "blocks", uid),
    { blockedUserIds: arrayUnion(blockedUid) },
    { merge: true },
  );
}

export async function unblockUser(uid: string, blockedUid: string): Promise<void> {
  await setDoc(
    doc(firestore, "blocks", uid),
    { blockedUserIds: arrayRemove(blockedUid) },
    { merge: true },
  );
}
