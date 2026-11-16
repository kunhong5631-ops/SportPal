import {
  BracketMatch,
  BracketRound,
  TournamentTeam,
} from "../types/tournament";
import { shuffle } from "./shuffle";

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 16;

export function roundsNeeded(teamCount: number): number {
  return Math.max(1, Math.ceil(Math.log2(teamCount)));
}

/**
 * Generates a single-elimination bracket with random seeding.
 *
 * When the team count isn't a power of 2 some teams get a first-round bye.
 * Every first-round match is guaranteed at least one real team, so a bye
 * never faces another bye — otherwise that branch would never produce a
 * winner and the bracket would stall.
 */
export function generateBracket(teams: TournamentTeam[]): BracketRound[] {
  if (teams.length < MIN_TEAMS) {
    throw new Error(`A bracket needs at least ${MIN_TEAMS} teams.`);
  }
  if (teams.length > MAX_TEAMS) {
    throw new Error(`A bracket supports at most ${MAX_TEAMS} teams.`);
  }

  const rounds = roundsNeeded(teams.length);
  const bracketSize = 2 ** rounds;
  const firstRoundMatchCount = bracketSize / 2;
  const seeded = shuffle(teams.map((t) => t.id));

  const bracket: BracketRound[] = [];
  const firstRound: BracketMatch[] = [];
  for (let i = 0; i < firstRoundMatchCount; i++) {
    const teamAId = seeded[i];
    const teamBId = seeded[firstRoundMatchCount + i] ?? null;
    firstRound.push({
      id: `r0-m${i}`,
      roundIndex: 0,
      matchIndex: i,
      teamAId,
      teamBId,
      winnerId: teamBId ? null : teamAId, // bye: auto-advance
    });
  }
  bracket.push({ roundIndex: 0, matches: firstRound });

  // Later rounds start empty and fill in as winners advance
  for (let r = 1; r < rounds; r++) {
    const matches: BracketMatch[] = [];
    for (let i = 0; i < bracketSize / 2 ** (r + 1); i++) {
      matches.push({
        id: `r${r}-m${i}`,
        roundIndex: r,
        matchIndex: i,
        teamAId: null,
        teamBId: null,
        winnerId: null,
      });
    }
    bracket.push({ roundIndex: r, matches });
  }

  return advanceWinners(bracket);
}

/** Copies every decided winner into its slot in the next round. */
function advanceWinners(bracket: BracketRound[]): BracketRound[] {
  const updated = bracket.map((r) => ({
    ...r,
    matches: r.matches.map((m) => ({ ...m })),
  }));

  for (let r = 0; r < updated.length - 1; r++) {
    for (const match of updated[r].matches) {
      if (!match.winnerId) continue;
      const nextMatch =
        updated[r + 1].matches[Math.floor(match.matchIndex / 2)];
      if (match.matchIndex % 2 === 0) {
        nextMatch.teamAId = match.winnerId;
      } else {
        nextMatch.teamBId = match.winnerId;
      }
    }
  }

  return updated;
}

export function setMatchWinner(
  bracket: BracketRound[],
  roundIndex: number,
  matchIndex: number,
  winnerId: string,
): BracketRound[] {
  const match = bracket[roundIndex]?.matches[matchIndex];
  if (!match) throw new Error("Match not found.");
  if (match.winnerId) throw new Error("This match already has a winner.");
  if (winnerId !== match.teamAId && winnerId !== match.teamBId) {
    throw new Error("Winner must be one of the teams in the match.");
  }

  const updated = bracket.map((r) => ({
    ...r,
    matches: r.matches.map((m) => ({ ...m })),
  }));
  updated[roundIndex].matches[matchIndex].winnerId = winnerId;
  return advanceWinners(updated);
}

/** Records a final score; the higher score wins and advances. */
export function setMatchScore(
  bracket: BracketRound[],
  roundIndex: number,
  matchIndex: number,
  scoreA: number,
  scoreB: number,
): BracketRound[] {
  if (![scoreA, scoreB].every((s) => Number.isInteger(s) && s >= 0)) {
    throw new Error("Scores must be whole numbers.");
  }
  if (scoreA === scoreB) {
    throw new Error("A match can't end in a tie. Enter the final score with a winner.");
  }
  const match = bracket[roundIndex]?.matches[matchIndex];
  if (!match?.teamAId || !match.teamBId) {
    throw new Error("This match isn't ready yet.");
  }
  const updated = setMatchWinner(
    bracket,
    roundIndex,
    matchIndex,
    scoreA > scoreB ? match.teamAId : match.teamBId,
  );
  const scored = updated[roundIndex].matches[matchIndex];
  scored.teamAScore = scoreA;
  scored.teamBScore = scoreB;
  return updated;
}

export function isBracketComplete(bracket: BracketRound[]): boolean {
  const finalRound = bracket[bracket.length - 1];
  return !!finalRound && finalRound.matches.every((m) => m.winnerId !== null);
}

export function getChampion(bracket: BracketRound[]): string | null {
  if (!isBracketComplete(bracket)) return null;
  return bracket[bracket.length - 1].matches[0]?.winnerId ?? null;
}

export function roundLabel(roundIndex: number, totalRounds: number): string {
  const fromEnd = totalRounds - 1 - roundIndex;
  if (fromEnd === 0) return "Final";
  if (fromEnd === 1) return "Semifinals";
  if (fromEnd === 2) return "Quarterfinals";
  return `Round ${roundIndex + 1}`;
}
