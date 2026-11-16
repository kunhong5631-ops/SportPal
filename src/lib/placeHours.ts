import { getApp } from "@react-native-firebase/app";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

// Mirrors SpotHours in functions/src/spotHours.ts
export interface SpotHours {
  status: "ok" | "raw" | "no_hours";
  openNow?: boolean;
  /** ISO time the open/closed state next changes */
  nextChange?: string;
  /** Today and the next 6 days: local-midnight start plus open intervals (ISO) */
  days?: { date: string; intervals: [string, string][] }[];
  /** The OpenStreetMap opening_hours text, e.g. "Mo-Fr 07:00-22:00" */
  raw?: string;
  placeName?: string;
}

interface SpotRequest {
  name: string;
  latitude: number;
  longitude: number;
}

const getSpotHours = httpsCallable<
  SpotRequest & { timeZone: string; region: string | null },
  SpotHours
>(getFunctions(getApp()), "getSpotHours", {
  // A first lookup can wait on busy OpenStreetMap servers (function allows 120s)
  timeout: 110 * 1000,
});

// Re-tapping, or other games at the same spot, reuse a recent answer
const REUSE_MS = 10 * 60 * 1000;
const recent = new Map<string, { at: number; result: Promise<SpotHours> }>();

/** "Etc/GMT+5"-style zone from the UTC offset, if the device doesn't report one */
function fallbackTimeZone(): string {
  const offsetHours = Math.round(new Date().getTimezoneOffset() / 60);
  // Etc/GMT zones use inverted signs: UTC-5 is "Etc/GMT+5"
  return offsetHours === 0 ? "UTC" : `Etc/GMT${offsetHours > 0 ? "+" : "-"}${Math.abs(offsetHours)}`;
}

/**
 * Opening hours from OpenStreetMap via the getSpotHours Cloud Function.
 * Sends the device's time zone so hours are evaluated in local time
 * (people look up spots near where they are).
 */
export function fetchSpotHours(spot: SpotRequest): Promise<SpotHours> {
  const key = `${spot.latitude.toFixed(4)},${spot.longitude.toFixed(4)}`;
  const hit = recent.get(key);
  if (hit && Date.now() - hit.at < REUSE_MS) return hit.result;

  const { timeZone, locale } = Intl.DateTimeFormat().resolvedOptions();
  const region = locale?.split("-").find((part) => /^[A-Z]{2}$/.test(part)) ?? null;
  const result = getSpotHours({
    name: spot.name,
    latitude: spot.latitude,
    longitude: spot.longitude,
    timeZone: timeZone || fallbackTimeZone(),
    region,
  }).then((r) => r.data);
  recent.set(key, { at: Date.now(), result });
  // Don't hold on to failures; let the next attempt try again
  result.catch(() => recent.delete(key));
  return result;
}
