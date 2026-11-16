import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps } from "react";
import { Sport } from "../types/game";
import { LngLat } from "../types/map";

export type SportIconName = ComponentProps<
  typeof MaterialCommunityIcons
>["name"];

export const COLORS = {
  primary: "#208AEF",
  primarySoft: "#EFF6FF",
  text: "#111827",
  textSecondary: "#374151",
  textMuted: "#6B7280",
  textFaint: "#9CA3AF",
  border: "#E5E7EB",
  surface: "#F3F4F6",
  surfaceAlt: "#F9FAFB",
  white: "#FFFFFF",
  dark: "#111827",
  danger: "#DC2626",
  dangerSoft: "#FEF2F2",
  success: "#16A34A",
  successSoft: "#DCFCE7",
  warning: "#F97316",
  gold: "#F59E0B",
  goldSoft: "#FEF3C7",
} as const;

export const SPORTS: Sport[] = [
  "basketball",
  "soccer",
  "tennis",
  "pickleball",
  "volleyball",
  "other",
];

export function isSport(value: unknown): value is Sport {
  return SPORTS.includes(value as Sport);
}

export const SPORT_LABELS: Record<Sport, string> = {
  basketball: "Basketball",
  soccer: "Soccer",
  tennis: "Tennis",
  pickleball: "Pickleball",
  volleyball: "Volleyball",
  other: "Other",
};

export const SPORT_COLORS: Record<Sport, string> = {
  basketball: "#F97316", // orange
  soccer: "#22C55E", // green
  tennis: "#EAB308", // yellow
  pickleball: "#3B82F6", // blue
  volleyball: "#EC4899", // pink
  other: "#8B5CF6", // purple
};

export const SPORT_ICONS: Record<Sport, SportIconName> = {
  basketball: "basketball",
  soccer: "soccer",
  tennis: "tennis",
  pickleball: "table-tennis", // closest available glyph
  volleyball: "volleyball",
  other: "creation", // sparkles
};

// Sensible starting roster size when a host picks a sport
export const SPORT_DEFAULT_PLAYERS: Record<Sport, number> = {
  basketball: 10,
  soccer: 14,
  tennis: 4,
  pickleball: 4,
  volleyball: 12,
  other: 8,
};

export const COMMON_TAGS = [
  "Beginner friendly",
  "Competitive",
  "Lights available",
  "Bring your own equipment",
  "Equipment provided",
  "Indoor",
  "Outdoor",
  "Free",
  "Coed",
] as const;

export const GAME_DURATIONS = [60, 90, 120, 180];
export const DEFAULT_GAME_DURATION = 90;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 50;

const DEFAULT_TEAM_SIZES = [1, 2, 3, 5];
// Racquet sports are played as singles or doubles
const TEAM_SIZES_BY_SPORT: Partial<Record<Sport, number[]>> = {
  tennis: [1, 2],
  pickleball: [1, 2],
};

export function teamSizeOptions(sport: Sport): number[] {
  return TEAM_SIZES_BY_SPORT[sport] ?? DEFAULT_TEAM_SIZES;
}

export const MAX_TEAMS_OPTIONS = [4, 8, 16];

export const DEFAULT_CENTER: LngLat = [-76.1474, 43.0481]; // Syracuse, NY
export const DEFAULT_ZOOM = 12;

// Public legal pages (docs/ published with GitHub Pages).
// TODO before release: replace with your real GitHub Pages address.
export const LEGAL_SITE_URL = "https://YOUR-GITHUB-USERNAME.github.io/sportPals";
export const TERMS_URL = `${LEGAL_SITE_URL}/terms`;
export const PRIVACY_URL = `${LEGAL_SITE_URL}/privacy-policy`;
