import { TournamentTeam } from "../types/tournament";
import { shuffle } from "./shuffle";

/**
 * Builds the final team list:
 *  1. Preformed teams that registered short-handed are topped up with solo players.
 *  2. Remaining solo players are split into new teams whose sizes differ by
 *     at most one (instead of leaving a single leftover player on their own).
 */
export function assignTeams(
  soloParticipantIds: string[],
  preformedTeams: TournamentTeam[],
  teamSize: number,
): TournamentTeam[] {
  const teams = preformedTeams.map((t) => ({
    ...t,
    playerIds: [...t.playerIds],
  }));
  const pool = shuffle(soloParticipantIds);

  for (const team of teams) {
    while (team.playerIds.length < teamSize && pool.length > 0) {
      team.playerIds.push(pool.pop()!);
    }
  }

  const newTeamCount = Math.ceil(pool.length / teamSize);
  const newTeams: TournamentTeam[] = Array.from(
    { length: newTeamCount },
    (_, i) => ({
      id: `team-${Date.now()}-${i}`,
      name: `Team ${i + 1}`,
      playerIds: [],
    }),
  );
  pool.forEach((uid, i) => newTeams[i % newTeamCount].playerIds.push(uid));

  return [...teams, ...newTeams];
}

/** How many teams assignTeams would produce, without shuffling anything. */
export function countTeams(
  soloCount: number,
  preformedTeams: TournamentTeam[],
  teamSize: number,
): number {
  const openSlots = preformedTeams.reduce(
    (sum, t) => sum + Math.max(0, teamSize - t.playerIds.length),
    0,
  );
  const leftover = Math.max(0, soloCount - openSlots);
  return preformedTeams.length + Math.ceil(leftover / teamSize);
}
