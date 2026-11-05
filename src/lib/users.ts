import {
  collection,
  documentId,
  getDocs,
  limit,
  query,
  where,
} from "@react-native-firebase/firestore";
import { UserProfile } from "../types/user";
import { firestore } from "./firebase";

const USERS = "users";
const IN_QUERY_LIMIT = 30; // Firestore caps `in` queries at 30 values

// Profiles rarely change mid-session, so cache them to avoid refetching
// the same roster every time a sheet opens.
const cache = new Map<string, UserProfile>();

export function cacheUserProfile(profile: UserProfile) {
  cache.set(profile.uid, profile);
}

export function getCachedProfiles(uids: string[]): Map<string, UserProfile> {
  const result = new Map<string, UserProfile>();
  for (const uid of uids) {
    const profile = cache.get(uid);
    if (profile) result.set(uid, profile);
  }
  return result;
}

export async function fetchUserProfiles(
  uids: string[],
): Promise<Map<string, UserProfile>> {
  const missing = [...new Set(uids)].filter((uid) => uid && !cache.has(uid));
  const chunks: string[][] = [];
  for (let i = 0; i < missing.length; i += IN_QUERY_LIMIT) {
    chunks.push(missing.slice(i, i + IN_QUERY_LIMIT));
  }
  await Promise.all(
    chunks.map(async (chunk) => {
      const snapshot = await getDocs(
        query(collection(firestore, USERS), where(documentId(), "in", chunk)),
      );
      snapshot.docs.forEach((d) =>
        cache.set(d.id, { ...(d.data() as UserProfile), uid: d.id }),
      );
    }),
  );
  return getCachedProfiles(uids);
}

/** Case-insensitive prefix search on display names. */
export async function searchUsersByName(
  text: string,
  maxResults = 8,
): Promise<UserProfile[]> {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const snapshot = await getDocs(
    query(
      collection(firestore, USERS),
      where("displayNameLower", ">=", q),
      where("displayNameLower", "<=", q + ""),
      limit(maxResults),
    ),
  );
  return snapshot.docs.map((d) => {
    const profile = { ...(d.data() as UserProfile), uid: d.id };
    cache.set(d.id, profile);
    return profile;
  });
}
