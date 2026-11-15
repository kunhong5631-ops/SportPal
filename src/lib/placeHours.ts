import { getApp } from "@react-native-firebase/app";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

// Mirrors SpotHours in functions/src/index.ts
export interface SpotHours {
  status: "ok" | "no_match" | "no_hours";
  openNow?: boolean;
  /** e.g. ["Monday: 7:00 AM – 10:00 PM", …], Monday first */
  weekdayDescriptions?: string[];
  nextOpenTime?: string;
  nextCloseTime?: string;
  businessStatus?: string;
  googleMapsUri?: string;
}

interface SpotRequest {
  name: string;
  latitude: number;
  longitude: number;
}

const getSpotHours = httpsCallable<SpotRequest, SpotHours>(
  getFunctions(getApp()),
  "getSpotHours",
);

// Each lookup is a billed Google request, so reuse a spot's result briefly:
// reopening a game, or several games at one park, costs a single call.
const REUSE_MS = 10 * 60 * 1000;
const recent = new Map<string, { at: number; result: Promise<SpotHours> }>();

/** Opening hours via the getSpotHours Cloud Function, which holds the Google Places key. */
export function fetchSpotHours(spot: SpotRequest): Promise<SpotHours> {
  const key = `${spot.latitude.toFixed(4)},${spot.longitude.toFixed(4)}`;
  const hit = recent.get(key);
  if (hit && Date.now() - hit.at < REUSE_MS) return hit.result;

  const result = getSpotHours({
    name: spot.name,
    latitude: spot.latitude,
    longitude: spot.longitude,
  }).then((r) => r.data);
  recent.set(key, { at: Date.now(), result });
  // Don't hold on to failures; let the next attempt try again
  result.catch(() => recent.delete(key));
  return result;
}
