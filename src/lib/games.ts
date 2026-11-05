import {
  addDoc,
  arrayRemove,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "@react-native-firebase/firestore";
import { Game, NewGame } from "../types/game";
import { DEFAULT_GAME_DURATION, isSport } from "../utils/constants";
import { isGameOver, spotsLeft } from "../utils/gameStatus";
import { firestore } from "./firebase";

const GAMES = "games";
const HOUR = 60 * 60 * 1000;
// Longest game is 3h, so this keeps in-progress games on the map
const LOOKBACK_MS = 4 * HOUR;

/** Normalizes a Firestore doc, filling defaults for fields older games lack. */
function toGame(id: string, data: DocumentData): Game {
  return {
    id,
    title: data.title ?? "Pickup game",
    sport: isSport(data.sport) ? data.sport : "other",
    description: data.description || undefined,
    latitude: data.latitude,
    longitude: data.longitude,
    locationName: data.locationName ?? "",
    playersNeeded: data.playersNeeded ?? 10,
    startTime: data.startTime,
    durationMinutes: data.durationMinutes ?? DEFAULT_GAME_DURATION,
    tags: data.tags ?? [],
    createdBy: data.createdBy,
    participantIds: data.participantIds ?? [],
    createdAt: data.createdAt,
  };
}

type Unsubscribe = () => void;

export function subscribeToUpcomingGames(
  onGames: (games: Game[]) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  const cutoff = new Date(Date.now() - LOOKBACK_MS).toISOString();
  return onSnapshot(
    query(collection(firestore, GAMES), where("startTime", ">=", cutoff)),
    (snapshot) => onGames(snapshot.docs.map((d) => toGame(d.id, d.data()))),
    onError,
  );
}

export function subscribeToGame(
  gameId: string,
  onGame: (game: Game | null) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(firestore, GAMES, gameId),
    (snap) => onGame(snap.exists() ? toGame(snap.id, snap.data()) : null),
    onError,
  );
}

/** Every game the user has joined or is hosting, past and upcoming. */
export function subscribeToUserGames(
  uid: string,
  onGames: (games: Game[]) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(firestore, GAMES),
      where("participantIds", "array-contains", uid),
    ),
    (snapshot) => onGames(snapshot.docs.map((d) => toGame(d.id, d.data()))),
    onError,
  );
}

export async function createGame(game: NewGame, hostUid: string): Promise<Game> {
  const data: DocumentData = {
    ...game,
    createdBy: hostUid,
    participantIds: [hostUid], // host auto-joins
    createdAt: new Date().toISOString(),
  };
  // Firestore rejects undefined values
  if (!data.description) delete data.description;
  const ref = await addDoc(collection(firestore, GAMES), data);
  return toGame(ref.id, data);
}

/**
 * Joins inside a transaction so two people can't grab the last spot at
 * the same time, and double-taps can't add someone twice.
 */
export async function joinGame(gameId: string, uid: string): Promise<void> {
  const ref = doc(firestore, GAMES, gameId);
  await runTransaction(firestore, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("This game has been cancelled.");
    const game = toGame(snap.id, snap.data());
    if (game.participantIds.includes(uid)) return;
    if (isGameOver(game, Date.now())) {
      throw new Error("This game has already ended.");
    }
    if (spotsLeft(game) === 0) {
      throw new Error("Sorry, this game just filled up.");
    }
    tx.update(ref, { participantIds: [...game.participantIds, uid] });
  });
}

export async function leaveGame(gameId: string, uid: string): Promise<void> {
  await updateDoc(doc(firestore, GAMES, gameId), {
    participantIds: arrayRemove(uid),
  });
}

/** Host-only: deletes the game along with its chat history. */
export async function cancelGame(gameId: string): Promise<void> {
  const messages = await getDocs(
    collection(firestore, GAMES, gameId, "messages"),
  );
  const BATCH_LIMIT = 450;
  for (let i = 0; i < messages.docs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(firestore);
    messages.docs
      .slice(i, i + BATCH_LIMIT)
      .forEach((m) => batch.delete(m.ref));
    await batch.commit();
  }
  const batch = writeBatch(firestore);
  batch.delete(doc(firestore, GAMES, gameId));
  await batch.commit();
}
