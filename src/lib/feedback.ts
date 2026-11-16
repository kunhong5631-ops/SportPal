import { addDoc, collection } from "@react-native-firebase/firestore";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { firestore } from "./firebase";

export const FEEDBACK_CATEGORIES = ["Bug", "Idea", "Other"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export const MAX_FEEDBACK_LENGTH = 2000;

interface FeedbackInput {
  uid: string;
  displayName: string;
  /** Only included when the user agrees to be replied to */
  replyEmail: string | null;
  category: FeedbackCategory;
  message: string;
}

/**
 * Saves feedback; the emailFeedback Cloud Function forwards it to the
 * developer's inbox. Nobody can read feedback back from the app.
 */
export async function sendFeedback(input: FeedbackInput): Promise<void> {
  await addDoc(collection(firestore, "feedback"), {
    ...input,
    message: input.message.trim().slice(0, MAX_FEEDBACK_LENGTH),
    platform: `${Platform.OS} ${Platform.Version}`,
    appVersion: Constants.expoConfig?.version ?? "unknown",
    createdAt: new Date().toISOString(),
  });
}
