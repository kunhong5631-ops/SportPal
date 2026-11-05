import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "@react-native-firebase/firestore";
import { ChatMessage } from "../types/chat";
import { UserProfile } from "../types/user";
import { firestore } from "./firebase";

const MESSAGE_LIMIT = 100;
export const MAX_MESSAGE_LENGTH = 1000;

/**
 * Streams the most recent messages, newest first (pair with an inverted list).
 * Ordering ascending with a limit would return the *oldest* messages and
 * new ones would never appear once a chat passed the limit.
 */
export function subscribeToGameChat(
  gameId: string,
  onMessages: (newestFirst: ChatMessage[]) => void,
  onError?: (e: Error) => void,
) {
  const messagesRef = collection(firestore, "games", gameId, "messages");
  const q = query(messagesRef, orderBy("createdAt", "desc"), limit(MESSAGE_LIMIT));

  return onSnapshot(
    q,
    (snapshot) => {
      const messages = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as ChatMessage[];
      onMessages(messages);
    },
    onError,
  );
}

export async function sendGameMessage(
  gameId: string,
  sender: UserProfile,
  text: string,
): Promise<void> {
  const messagesRef = collection(firestore, "games", gameId, "messages");
  await addDoc(messagesRef, {
    senderId: sender.uid,
    senderName: sender.displayName,
    senderAvatarType: sender.avatarType,
    senderPhotoURL: sender.photoURL ?? null,
    senderPresetId: sender.presetId ?? null,
    senderAvatarColor: sender.avatarColor ?? null,
    text: text.trim().slice(0, MAX_MESSAGE_LENGTH),
    createdAt: new Date().toISOString(),
  });
}
