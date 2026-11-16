import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
  type DocumentData,
} from "@react-native-firebase/firestore";
import {
  NewTournament,
  Tournament,
  TournamentTeam,
} from "../types/tournament";
import {
  MAX_TEAMS,
  MIN_TEAMS,
  generateBracket,
  isBracketComplete,
  setMatchScore,
} from "../utils/bracket";
import { isSport } from "../utils/constants";
import { assignTeams } from "../utils/teamAssignment";
import { firestore } from "./firebase";

const TOURNAMENTS = "tournaments";
const DAY = 24 * 60 * 60 * 1000;

type Unsubscribe = () => void;

function toTournament(id: string, data: DocumentData): Tournament {
  const teamSize = data.teamSize ?? 1;
  const maxParticipants = data.maxParticipants ?? 8;
  return {
    id,
    title: data.title ?? "Tournament",
    sport: isSport(data.sport) ? data.sport : "other",
    locationName: data.locationName ?? "",
    latitude: data.latitude,
    longitude: data.longitude,
    startTime: data.startTime,
    createdBy: data.createdBy,
    scorekeeperIds: data.scorekeeperIds ?? [],
    teamSize,
    // Older tournaments only stored maxParticipants
    maxTeams:
      data.maxTeams ??
      Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, Math.floor(maxParticipants / teamSize))),
    maxParticipants,
    participantIds: data.participantIds ?? [],
    preformedTeams: data.preformedTeams ?? [],
    teams: data.teams ?? [],
    bracket: data.bracket ?? [],
    status: data.status ?? "registering",
    createdAt: data.createdAt ?? "",
  };
}

export async function createTournament(
  tournament: NewTournament,
  organizerUid: string,
  organizerPlays: boolean,
): Promise<string> {
  const ref = await addDoc(collection(firestore, TOURNAMENTS), {
    ...tournament,
    maxParticipants: tournament.maxTeams * tournament.teamSize,
    createdBy: organizerUid,
    scorekeeperIds: [],
    participantIds: organizerPlays ? [organizerUid] : [],
    preformedTeams: [],
    teams: [],
    bracket: [],
    status: "registering",
    createdAt: new Date().toISOString(),
  });
  return ref.id;
}

export function subscribeToUpcomingTournaments(
  onUpdate: (tournaments: Tournament[]) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  const cutoff = new Date(Date.now() - DAY).toISOString();
  return onSnapshot(
    query(collection(firestore, TOURNAMENTS), where("startTime", ">=", cutoff)),
    (snapshot) =>
      onUpdate(snapshot.docs.map((d) => toTournament(d.id, d.data()))),
    onError,
  );
}

export function subscribeToTournament(
  tournamentId: string,
  onUpdate: (t: Tournament | null) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(firestore, TOURNAMENTS, tournamentId),
    (snap) => onUpdate(snap.exists() ? toTournament(snap.id, snap.data()) : null),
    onError,
  );
}

/** Tournaments the user is playing in or organizing. */
export function subscribeToUserTournaments(
  uid: string,
  onUpdate: (tournaments: Tournament[]) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  let joined = new Map<string, Tournament>();
  let organized = new Map<string, Tournament>();
  const emit = () => {
    const merged = new Map([...joined, ...organized]);
    onUpdate(
      [...merged.values()].sort((a, b) =>
        a.startTime.localeCompare(b.startTime),
      ),
    );
  };
  const col = collection(firestore, TOURNAMENTS);
  const unsubJoined = onSnapshot(
    query(col, where("participantIds", "array-contains", uid)),
    (snapshot) => {
      joined = new Map(
        snapshot.docs.map((d) => [d.id, toTournament(d.id, d.data())]),
      );
      emit();
    },
    onError,
  );
  const unsubOrganized = onSnapshot(
    query(col, where("createdBy", "==", uid)),
    (snapshot) => {
      organized = new Map(
        snapshot.docs.map((d) => [d.id, toTournament(d.id, d.data())]),
      );
      emit();
    },
    onError,
  );
  return () => {
    unsubJoined();
    unsubOrganized();
  };
}

/**
 * Reads the latest tournament and applies `mutate` atomically, so concurrent
 * sign-ups can't overfill it or overwrite each other's changes.
 */
async function updateTournament(
  tournamentId: string,
  mutate: (t: Tournament) => DocumentData | null,
): Promise<void> {
  const ref = doc(firestore, TOURNAMENTS, tournamentId);
  await runTransaction(firestore, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("This tournament no longer exists.");
    const changes = mutate(toTournament(snap.id, snap.data()));
    if (changes) tx.update(ref, changes);
  });
}

function assertRegistering(t: Tournament) {
  if (t.status !== "registering") {
    throw new Error("Registration for this tournament is closed.");
  }
}

export function joinTournamentSolo(tournamentId: string, uid: string) {
  return updateTournament(tournamentId, (t) => {
    assertRegistering(t);
    if (t.participantIds.includes(uid)) return null;
    if (t.participantIds.length >= t.maxParticipants) {
      throw new Error("This tournament is full.");
    }
    return { participantIds: [...t.participantIds, uid] };
  });
}

export function registerTeam(
  tournamentId: string,
  teamName: string,
  playerIds: string[],
) {
  return updateTournament(tournamentId, (t) => {
    assertRegistering(t);
    if (playerIds.some((uid) => t.participantIds.includes(uid))) {
      throw new Error("Someone on your team is already registered.");
    }
    if (t.preformedTeams.length >= t.maxTeams) {
      throw new Error("There are no team slots left.");
    }
    if (t.participantIds.length + playerIds.length > t.maxParticipants) {
      throw new Error("There aren't enough spots left for your whole team.");
    }
    const nameTaken = t.preformedTeams.some(
      (team) => team.name.toLowerCase() === teamName.toLowerCase(),
    );
    if (nameTaken) throw new Error("That team name is already taken.");

    const team: TournamentTeam = {
      id: `team-${Date.now()}`,
      name: teamName,
      playerIds,
    };
    return {
      preformedTeams: [...t.preformedTeams, team],
      participantIds: [...t.participantIds, ...playerIds],
    };
  });
}

export function leaveTournament(tournamentId: string, uid: string) {
  return updateTournament(tournamentId, (t) => {
    assertRegistering(t);
    if (!t.participantIds.includes(uid)) return null;
    const preformedTeams = t.preformedTeams
      .map((team) => ({
        ...team,
        playerIds: team.playerIds.filter((id) => id !== uid),
      }))
      .filter((team) => team.playerIds.length > 0);
    return {
      participantIds: t.participantIds.filter((id) => id !== uid),
      preformedTeams,
    };
  });
}

/** Organizer action: locks registration, auto-assigns teams, generates the bracket. */
export function startTournament(tournamentId: string) {
  return updateTournament(tournamentId, (t) => {
    assertRegistering(t);
    const preformedIds = new Set(t.preformedTeams.flatMap((x) => x.playerIds));
    const solo = t.participantIds.filter((uid) => !preformedIds.has(uid));
    const teams = assignTeams(solo, t.preformedTeams, t.teamSize);
    if (teams.length < MIN_TEAMS) {
      throw new Error(`You need at least ${MIN_TEAMS} teams to start.`);
    }
    return { teams, bracket: generateBracket(teams), status: "in_progress" };
  });
}

/** Organizer or scorekeeper: records a match's final score; the higher score advances. */
export function reportMatchScore(
  tournamentId: string,
  roundIndex: number,
  matchIndex: number,
  scoreA: number,
  scoreB: number,
) {
  return updateTournament(tournamentId, (t) => {
    if (t.status !== "in_progress") {
      throw new Error("This tournament isn't in progress.");
    }
    const bracket = setMatchScore(t.bracket, roundIndex, matchIndex, scoreA, scoreB);
    return {
      bracket,
      status: isBracketComplete(bracket) ? "completed" : "in_progress",
    };
  });
}

/** Organizer only: lets another user enter match scores. */
export async function addScorekeeper(tournamentId: string, uid: string): Promise<void> {
  await updateDoc(doc(firestore, TOURNAMENTS, tournamentId), {
    scorekeeperIds: arrayUnion(uid),
  });
}

export async function removeScorekeeper(tournamentId: string, uid: string): Promise<void> {
  await updateDoc(doc(firestore, TOURNAMENTS, tournamentId), {
    scorekeeperIds: arrayRemove(uid),
  });
}

export async function deleteTournament(tournamentId: string): Promise<void> {
  await deleteDoc(doc(firestore, TOURNAMENTS, tournamentId));
}
