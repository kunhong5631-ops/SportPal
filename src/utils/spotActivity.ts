import { Game } from "../types/game";
import { COLORS } from "./constants";
import { formatDayLabel, formatTime } from "./formatDate";
import { gameStartMs, getGameStatus } from "./gameStatus";
import { distanceKm } from "./geo";

export type ActivityLevel = "busy" | "active" | "soon" | "quiet";

export interface SpotActivity {
  level: ActivityLevel;
  label: string;
  detail: string;
  color: string;
}

// Games within this distance count as the same park or gym
export const SAME_SPOT_KM = 0.15;

const BUSY_LIVE_GAMES = 2;
const BUSY_LIVE_PLAYERS = 12;
const SOON_MS = 60 * 60 * 1000;
const LOOKAHEAD_MS = 12 * 60 * 60 * 1000;

const LEVEL_META: Record<ActivityLevel, { label: string; color: string }> = {
  busy: { label: "Busy now", color: COLORS.warning },
  active: { label: "Active now", color: COLORS.success },
  soon: { label: "Starting soon", color: COLORS.primary },
  quiet: { label: "Quiet right now", color: COLORS.textFaint },
};

export function gamesNearSpot(
  games: Game[],
  spot: { latitude: number; longitude: number },
): Game[] {
  return games.filter((g) => distanceKm(g, spot) < SAME_SPOT_KM);
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * How busy a spot is, from SportPals' own games there: what's being played
 * right now, and what's coming up next.
 *
 * `excludeFromNext` keeps the game you're looking at from being listed as
 * "the next game" at its own spot.
 */
export function getSpotActivity(
  gamesAtSpot: Game[],
  now: number,
  excludeFromNext?: string,
): SpotActivity {
  const live = gamesAtSpot.filter((g) => getGameStatus(g, now) === "live");
  const livePlayers = live.reduce((sum, g) => sum + g.participantIds.length, 0);
  const upcoming = gamesAtSpot
    .filter((g) => {
      const status = getGameStatus(g, now);
      return status !== "live" && status !== "ended";
    })
    .sort((a, b) => gameStartMs(a) - gameStartMs(b));
  // By start time rather than status, so a full game starting soon still counts
  const startingSoon = upcoming.some((g) => gameStartMs(g) - now <= SOON_MS);

  let level: ActivityLevel = "quiet";
  if (live.length >= BUSY_LIVE_GAMES || livePlayers >= BUSY_LIVE_PLAYERS) {
    level = "busy";
  } else if (live.length > 0) {
    level = "active";
  } else if (startingSoon) {
    level = "soon";
  }

  const next = upcoming.find(
    (g) => g.id !== excludeFromNext && gameStartMs(g) - now <= LOOKAHEAD_MS,
  );
  const parts = [
    live.length > 0
      ? `${plural(live.length, "game")}, ${plural(livePlayers, "player")} on now`
      : "No games on right now",
    next
      ? `next at ${formatTime(next.startTime)}${
          formatDayLabel(next.startTime, now) === "Today"
            ? ""
            : ` ${formatDayLabel(next.startTime, now).toLowerCase()}`
        }`
      : null,
  ];

  return {
    level,
    ...LEVEL_META[level],
    detail: parts.filter(Boolean).join(" · "),
  };
}
