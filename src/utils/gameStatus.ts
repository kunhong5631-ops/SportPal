import { Game, GameStatus } from "../types/game";
import { COLORS } from "./constants";

const MINUTE = 60 * 1000;
const STARTING_SOON_WINDOW = 60 * MINUTE;

export function gameStartMs(game: Game): number {
  return new Date(game.startTime).getTime();
}

export function gameEndMs(game: Game): number {
  return gameStartMs(game) + game.durationMinutes * MINUTE;
}

export function spotsLeft(game: Game): number {
  return Math.max(0, game.playersNeeded - game.participantIds.length);
}

export function isGameOver(game: Game, now: number): boolean {
  return now >= gameEndMs(game);
}

export function getGameStatus(game: Game, now: number): GameStatus {
  const start = gameStartMs(game);
  if (now >= gameEndMs(game)) return "ended";
  if (now >= start) return "live";
  if (spotsLeft(game) === 0) return "full";
  if (start - now <= STARTING_SOON_WINDOW) return "starting_soon";
  return "open";
}

export const GAME_STATUS_META: Record<
  GameStatus,
  { label: string; color: string; background: string }
> = {
  open: { label: "Open", color: COLORS.success, background: COLORS.successSoft },
  starting_soon: {
    label: "Starting soon",
    color: COLORS.warning,
    background: "#FFEDD5",
  },
  live: { label: "Happening now", color: "#7C3AED", background: "#EDE9FE" },
  full: { label: "Full", color: COLORS.danger, background: COLORS.dangerSoft },
  ended: { label: "Ended", color: COLORS.textMuted, background: COLORS.surface },
};
