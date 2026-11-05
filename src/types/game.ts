export type Sport =
  | "basketball"
  | "soccer"
  | "tennis"
  | "pickleball"
  | "volleyball"
  | "other";

// Derived from the game's time and roster on the client — never stored.
export type GameStatus = "open" | "starting_soon" | "live" | "full" | "ended";

export interface Game {
  id: string;
  title: string;
  sport: Sport;
  description?: string;
  latitude: number;
  longitude: number;
  locationName: string;
  playersNeeded: number;
  startTime: string; // ISO string
  durationMinutes: number;
  tags: string[];
  createdBy: string; // uid of host
  participantIds: string[]; // everyone who joined, host included
  createdAt?: string;
}

export type NewGame = Omit<
  Game,
  "id" | "createdBy" | "participantIds" | "createdAt"
>;
