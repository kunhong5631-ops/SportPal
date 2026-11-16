import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { logger } from "firebase-functions";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";

initializeApp();

const placesApiKey = defineSecret("GOOGLE_PLACES_API_KEY");
const PLACES_API = "https://places.googleapis.com/v1";

// How far from the pin a Google place may be and still count as "this spot"
const MATCH_RADIUS_M = 200;
// Spots with no Google match are retried after this long (new places get added)
const NO_MATCH_RETRY_MS = 30 * 24 * 60 * 60 * 1000;

export interface SpotHours {
  status: "ok" | "no_match" | "no_hours";
  openNow?: boolean;
  /** e.g. ["Monday: 7:00 AM – 10:00 PM", …], Monday first */
  weekdayDescriptions?: string[];
  nextOpenTime?: string;
  nextCloseTime?: string;
  businessStatus?: string;
  googleMapsUri?: string;
}

interface SpotRequest {
  name: string;
  latitude: number;
  longitude: number;
}

function parseRequest(data: unknown): SpotRequest {
  const { name, latitude, longitude } = (data ?? {}) as Record<string, unknown>;
  const valid =
    typeof name === "string" &&
    name.trim().length > 0 &&
    name.length <= 100 &&
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  if (!valid) throw new HttpsError("invalid-argument", "A spot name and coordinates are required.");
  return { name: name.trim(), latitude, longitude };
}

/** Same ~11 m grid the app uses to group games at one spot */
function spotKey({ latitude, longitude }: SpotRequest): string {
  return `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
}

// Only the fields this file requests via X-Goog-FieldMask
interface SearchTextResponse {
  places?: { id?: string }[];
}

interface OpeningHours {
  openNow?: boolean;
  weekdayDescriptions?: string[];
  nextOpenTime?: string;
  nextCloseTime?: string;
}

interface PlaceDetailsResponse {
  currentOpeningHours?: OpeningHours;
  regularOpeningHours?: OpeningHours;
  businessStatus?: string;
  googleMapsUri?: string;
}

async function placesFetch<T>(
  path: string,
  apiKey: string,
  fieldMask: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${PLACES_API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": fieldMask,
    },
  });
  if (res.status === 429) {
    // Daily quota reached (the cap set in Cloud console)
    throw new HttpsError("resource-exhausted", "Hours lookups are paused for today.");
  }
  if (!res.ok) {
    console.error("Places API error", res.status, await res.text());
    throw new HttpsError("unavailable", "Couldn't reach Google Places.");
  }
  return (await res.json()) as T;
}

/**
 * Finds the Google place at a spot. Requests only place IDs, which Google
 * bills as "Text Search Essentials (IDs Only)" — free with no usage cap.
 * Tries the spot's own name first, then the nearest park (for courts that
 * are named after the court rather than the park they're in).
 */
async function findPlaceId(spot: SpotRequest, apiKey: string): Promise<string | null> {
  const dLat = MATCH_RADIUS_M / 111_320;
  const dLng = dLat / Math.cos((spot.latitude * Math.PI) / 180);
  const locationRestriction = {
    rectangle: {
      low: { latitude: spot.latitude - dLat, longitude: spot.longitude - dLng },
      high: { latitude: spot.latitude + dLat, longitude: spot.longitude + dLng },
    },
  };

  for (const textQuery of [spot.name, "park"]) {
    const json = await placesFetch<SearchTextResponse>("/places:searchText", apiKey, "places.id", {
      method: "POST",
      body: JSON.stringify({ textQuery, pageSize: 1, locationRestriction }),
    });
    const id = json.places?.[0]?.id;
    if (typeof id === "string") return id;
  }
  return null;
}

/**
 * Opening hours for a spot. Callable by signed-in users from the app.
 *
 * Google allows storing place IDs indefinitely, so the spot → place match is
 * saved in Firestore (places/{spotKey}) and only looked up once. The hours
 * themselves are fetched fresh each call and never stored.
 */
export const getSpotHours = onCall(
  { secrets: [placesApiKey], maxInstances: 10 },
  async (request): Promise<SpotHours> => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in to see hours.");
    }
    const spot = parseRequest(request.data);
    const apiKey = placesApiKey.value();
    const ref = getFirestore().doc(`places/${spotKey(spot)}`);

    const cached = (await ref.get()).data();
    let placeId: string | null;
    const retryNoMatch =
      cached?.googlePlaceId === null &&
      cached.matchedAt instanceof Timestamp &&
      Date.now() - cached.matchedAt.toMillis() > NO_MATCH_RETRY_MS;

    if (cached && !retryNoMatch) {
      placeId = cached.googlePlaceId ?? null;
    } else {
      placeId = await findPlaceId(spot, apiKey);
      await ref.set({
        googlePlaceId: placeId,
        spotName: spot.name,
        matchedAt: FieldValue.serverTimestamp(),
      });
    }

    if (!placeId) return { status: "no_match" };

    // Opening-hours fields are billed as "Place Details Enterprise"
    const place = await placesFetch<PlaceDetailsResponse>(
      `/places/${encodeURIComponent(placeId)}`,
      apiKey,
      "currentOpeningHours,regularOpeningHours,businessStatus,googleMapsUri",
    );
    const hours = place.currentOpeningHours ?? place.regularOpeningHours;
    if (!hours?.weekdayDescriptions?.length) {
      return {
        status: "no_hours",
        businessStatus: place.businessStatus,
        googleMapsUri: place.googleMapsUri,
      };
    }
    return {
      status: "ok",
      openNow: hours.openNow,
      weekdayDescriptions: hours.weekdayDescriptions,
      nextOpenTime: place.currentOpeningHours?.nextOpenTime,
      nextCloseTime: place.currentOpeningHours?.nextCloseTime,
      businessStatus: place.businessStatus,
      googleMapsUri: place.googleMapsUri,
    };
  },
);

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
// Ended events stay this long so they still show in players' history
const HISTORY_DAYS = 30;
// Matches DEFAULT_GAME_DURATION in the app, for games saved without a duration
const DEFAULT_GAME_DURATION_MIN = 90;
// Tournaments have no duration; assume one wraps up within a day of starting
const TOURNAMENT_LENGTH_MS = DAY;
const CLEANUP_BATCH = 500;

/**
 * Deletes docs in `collection` whose computed end time is before `cutoffMs`,
 * including subcollections (e.g. a game's chat). Returns how many were deleted.
 */
async function deleteEndedBefore(
  collection: string,
  cutoffMs: number,
  endMsOf: (data: FirebaseFirestore.DocumentData) => number,
): Promise<{ deleted: number; hasMore: boolean }> {
  const db = getFirestore();
  // Nothing ends before it starts, so only docs that started before the cutoff
  // can qualify; each one's actual end time is checked below.
  const snapshot = await db
    .collection(collection)
    .where("startTime", "<", new Date(cutoffMs).toISOString())
    .limit(CLEANUP_BATCH)
    .get();

  let deleted = 0;
  for (const doc of snapshot.docs) {
    if (!(endMsOf(doc.data()) < cutoffMs)) continue; // ended within the window: keep
    await db.recursiveDelete(doc.ref);
    deleted++;
  }
  return { deleted, hasMore: snapshot.size === CLEANUP_BATCH };
}

/** Nightly cleanup of games and tournaments that ended more than HISTORY_DAYS ago. */
export const cleanUpOldEvents = onSchedule(
  { schedule: "every day 03:00", timeZone: "America/New_York" },
  async () => {
    const cutoffMs = Date.now() - HISTORY_DAYS * DAY;

    const games = await deleteEndedBefore(
      "games",
      cutoffMs,
      (g) =>
        new Date(g.startTime).getTime() +
        (g.durationMinutes ?? DEFAULT_GAME_DURATION_MIN) * MINUTE,
    );
    const tournaments = await deleteEndedBefore(
      "tournaments",
      cutoffMs,
      (t) => new Date(t.startTime).getTime() + TOURNAMENT_LENGTH_MS,
    );

    const more = games.hasMore || tournaments.hasMore ? "; more remain for the next run" : "";
    logger.info(
      `Deleted ${games.deleted} game(s) and ${tournaments.deleted} tournament(s) ` +
        `that ended more than ${HISTORY_DAYS} days ago${more}`,
    );

    // Older profiles stored the user's email where any signed-in user could read
    // it. The app removes it on next launch; this catches users who don't return.
    const withEmail = await getFirestore()
      .collection("users")
      .where("email", ">", "")
      .limit(CLEANUP_BATCH)
      .get();
    if (!withEmail.empty) {
      const writer = getFirestore().bulkWriter();
      withEmail.docs.forEach((d) => writer.update(d.ref, { email: FieldValue.delete() }));
      await writer.close();
      logger.info(`Removed stored email from ${withEmail.size} profile(s)`);
    }
  },
);

interface TeamDoc {
  id: string;
  name: string;
  playerIds: string[];
}

/**
 * Permanently deletes the caller's account and personal data (required by
 * Google Play for apps with sign-up):
 *  - games they host (with chats) and tournaments they organize
 *  - their spot in other games and tournaments
 *  - every chat message they sent, their avatar photo and profile
 *  - finally the sign-in account itself
 */
export const deleteAccount = onCall({ timeoutSeconds: 300 }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in to delete your account.");
  }
  const uid = request.auth.uid;
  const db = getFirestore();

  // Games: delete the ones they host, leave the rest
  const [joinedGames, hostedGames] = await Promise.all([
    db.collection("games").where("participantIds", "array-contains", uid).get(),
    db.collection("games").where("createdBy", "==", uid).get(),
  ]);
  const hostedIds = new Set(hostedGames.docs.map((d) => d.id));
  for (const game of hostedGames.docs) await db.recursiveDelete(game.ref);
  for (const game of joinedGames.docs) {
    if (hostedIds.has(game.id)) continue;
    await game.ref.update({ participantIds: FieldValue.arrayRemove(uid) });
  }

  // Chat messages they sent anywhere (collection-group index: firestore.indexes.json)
  const messages = await db.collectionGroup("messages").where("senderId", "==", uid).get();
  const writer = db.bulkWriter();
  messages.docs.forEach((m) => writer.delete(m.ref));
  await writer.close();

  // Tournaments: delete the ones they organize, remove them from the rest
  const [joinedTournaments, organized] = await Promise.all([
    db.collection("tournaments").where("participantIds", "array-contains", uid).get(),
    db.collection("tournaments").where("createdBy", "==", uid).get(),
  ]);
  const organizedIds = new Set(organized.docs.map((d) => d.id));
  for (const t of organized.docs) await t.ref.delete();
  const withoutUser = (teams: TeamDoc[] = []) =>
    teams.map((team) => ({ ...team, playerIds: team.playerIds.filter((id) => id !== uid) }));
  for (const t of joinedTournaments.docs) {
    if (organizedIds.has(t.id)) continue;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(t.ref);
      if (!snap.exists) return;
      const data = snap.data()!;
      tx.update(t.ref, {
        participantIds: FieldValue.arrayRemove(uid),
        // drop now-empty pre-registered teams; bracket teams stay so results still read correctly
        preformedTeams: withoutUser(data.preformedTeams).filter((team) => team.playerIds.length > 0),
        teams: withoutUser(data.teams),
      });
    });
  }

  // Profile photo (a failure here shouldn't block deleting everything else)
  try {
    await getStorage().bucket().file(`avatars/${uid}.jpg`).delete({ ignoreNotFound: true });
  } catch (e) {
    logger.error("Couldn't delete avatar for deleted account", { uid, error: String(e) });
  }

  await db.doc(`users/${uid}`).delete();
  // their private block list (reports they filed are kept for safety review)
  await db.doc(`blocks/${uid}`).delete();
  // Last, so a failure above can be retried by the still-signed-in user
  await getAuth().deleteUser(uid);

  logger.info("Deleted account", {
    uid,
    hostedGames: hostedGames.size,
    leftGames: joinedGames.size - hostedIds.size,
    messages: messages.size,
    tournaments: organized.size,
  });
  return { deleted: true };
});
