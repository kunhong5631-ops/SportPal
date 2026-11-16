import { Sport } from "./game";

export interface TournamentTeam {
  id: string;
  name: string;
  playerIds: string[];
}

export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  teamAId: string | null;
  teamBId: string | null;
  winnerId: string | null;
  teamAScore?: number;
  teamBScore?: number;
}

export interface BracketRound {
  roundIndex: number;
  matches: BracketMatch[];
}

export type TournamentStatus =
  | "registering"
  | "teams_assigned"
  | "in_progress"
  | "completed";

export interface Tournament {
  id: string;
  title: string;
  sport: Sport;
  locationName: string;
  latitude: number;
  longitude: number;
  startTime: string;
  createdBy: string;
  /** Users the organizer has allowed to enter match scores */
  scorekeeperIds: string[];
  maxTeams: number;
  maxParticipants: number; // maxTeams * teamSize
  teamSize: number;
  participantIds: string[]; // everyone registered, solo or as part of a team
  preformedTeams: TournamentTeam[]; // teams that registered together
  teams: TournamentTeam[]; // final bracket teams (preformed + auto-assigned solo players)
  bracket: BracketRound[];
  status: TournamentStatus;
  createdAt: string;
}

export interface NewTournament {
  title: string;
  sport: Sport;
  locationName: string;
  latitude: number;
  longitude: number;
  startTime: string;
  teamSize: number;
  maxTeams: number;
}
