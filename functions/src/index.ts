import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { logger } from "firebase-functions";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";

initializeApp();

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
  // feedback they sent (it can include their email address)
  const feedback = await db.collection("feedback").where("uid", "==", uid).get();
  await Promise.all(feedback.docs.map((d) => d.ref.delete()));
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

export { getSpotHours } from "./spotHours";
export { emailFeedback } from "./feedback";
