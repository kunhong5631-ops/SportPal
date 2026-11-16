// Opening hours from OpenStreetMap. OSM data is ODbL-licensed: free to show and
// cache with the "© OpenStreetMap contributors" credit. Hours are parsed here on
// the server with opening_hours.js, an LGPL library we keep out of the shipped app.
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { HttpsError, onCall } from "firebase-functions/v2/https";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const OpeningHours = require("opening_hours");

// Public Overpass servers are often busy or down, so all are asked at once and
// the first good answer wins. Lookups are rare (cached ~30 days per spot), so
// this stays well within their fair-use policies.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
// Fits inside the function's timeout, with room to parse and cache the answer
const OVERPASS_TIMEOUT_MS = 80 * 1000;
// Identify ourselves, per the public Overpass instance's usage policy
const OVERPASS_USER_AGENT = "SportPals/1.0 (pickup sports app; Firebase Cloud Functions)";
const SEARCH_RADIUS_M = 150;
// OSM data changes slowly; re-check a spot this often
const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;

const SPORTS_LEISURE = new Set([
  "pitch", "sports_centre", "sports_hall", "fitness_centre", "track",
  "stadium", "ice_rink", "swimming_pool",
]);
const PARK_LEISURE = new Set([
  "park", "recreation_ground", "playground", "common", "garden", "nature_reserve",
]);

interface OsmPlace {
  type: string;
  id: number;
  name: string | null;
  openingHours: string;
}

export interface SpotHours {
  status: "ok" | "raw" | "no_hours";
  openNow?: boolean;
  /** ISO time the open/closed state next changes */
  nextChange?: string;
  /** Today and the next 6 days: local-midnight start plus open intervals (ISO) */
  days?: { date: string; intervals: [string, string][] }[];
  /** The OSM opening_hours text, e.g. "Mo-Fr 07:00-22:00" */
  raw?: string;
  placeName?: string;
}

interface HoursRequest {
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  region: string | null;
}

function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function parseRequest(data: unknown): HoursRequest {
  const { name, latitude, longitude, timeZone, region } = (data ?? {}) as Record<string, unknown>;
  if (
    typeof name !== "string" || name.length > 100 ||
    typeof latitude !== "number" || Math.abs(latitude) > 90 ||
    typeof longitude !== "number" || Math.abs(longitude) > 180 ||
    !isTimeZone(timeZone)
  ) {
    throw new HttpsError("invalid-argument", "A spot, its coordinates and a time zone are required.");
  }
  return {
    name: name.trim(),
    latitude,
    longitude,
    timeZone,
    region: typeof region === "string" && /^[A-Za-z]{2}$/.test(region) ? region.toLowerCase() : null,
  };
}

const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim();

/** Same name, or sharing a distinctive word ("Thornden Park courts" ~ "Thornden Park") */
function namesMatch(a: string, b: string): boolean {
  const x = normalizeName(a);
  const y = normalizeName(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const words = new Set(x.split(/\s+/).filter((w) => w.length >= 4 && w !== "park"));
  return y.split(/\s+/).some((w) => words.has(w));
}

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** Nearby OSM sports facilities and parks with opening hours; best match first. */
async function findOsmPlace(spot: HoursRequest): Promise<OsmPlace | null> {
  const query =
    `[out:json][timeout:20];` +
    `nwr(around:${SEARCH_RADIUS_M},${spot.latitude},${spot.longitude})["opening_hours"];` +
    `out center tags 60;`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);
  let elements: OverpassElement[];
  try {
    elements = await Promise.any(
      OVERPASS_URLS.map(async (url) => {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              "User-Agent": OVERPASS_USER_AGENT,
            },
            body: "data=" + encodeURIComponent(query),
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          // Busy servers sometimes answer 200 with an error page instead of JSON
          const json = (await res.json()) as { elements?: OverpassElement[] };
          if (!Array.isArray(json.elements)) throw new Error("No elements in response");
          return json.elements;
        } catch (e) {
          if (!controller.signal.aborted) logger.warn("Overpass server failed", { url, error: String(e) });
          throw e;
        }
      }),
    );
  } catch {
    throw new HttpsError("unavailable", "OpenStreetMap is busy right now. Try again shortly.");
  } finally {
    clearTimeout(timeout);
    controller.abort(); // stop the slower servers once one has answered
  }


  const candidates = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const leisure = tags.leisure ?? "";
    // 0 = a sports facility, 1 = a park or community space; anything else doesn't apply
    let category: number | null = null;
    if (tags.sport || SPORTS_LEISURE.has(leisure)) category = 0;
    else if (PARK_LEISURE.has(leisure) || tags.amenity === "community_centre") category = 1;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (category === null || lat === undefined || lon === undefined || !tags.opening_hours) continue;

    const dy = (lat - spot.latitude) * 111_320;
    const dx = (lon - spot.longitude) * 111_320 * Math.cos((spot.latitude * Math.PI) / 180);
    candidates.push({
      place: { type: el.type, id: el.id, name: tags.name ?? null, openingHours: tags.opening_hours },
      nameMatch: tags.name ? namesMatch(spot.name, tags.name) : false,
      category,
      distance: Math.hypot(dx, dy),
    });
  }
  candidates.sort(
    (a, b) =>
      Number(b.nameMatch) - Number(a.nameMatch) ||
      a.category - b.category ||
      a.distance - b.distance,
  );
  return candidates[0]?.place ?? null;
}

/** Evaluates OSM hours in the spot's own time zone (see the concurrency note below). */
export function evaluateHours(place: OsmPlace, spot: HoursRequest, now = new Date()): SpotHours {
  const posted: SpotHours = {
    status: "raw",
    raw: place.openingHours,
    placeName: place.name ?? undefined,
  };
  const previousTz = process.env.TZ;
  process.env.TZ = spot.timeZone; // Node applies TZ changes to later Date operations
  try {
    const nominatim = {
      // opening_hours.js only computes real sunrise/sunset when these are strings
      lat: String(spot.latitude),
      lon: String(spot.longitude),
      address: spot.region ? { country_code: spot.region, state: "" } : {},
    };
    const oh = new OpeningHours(place.openingHours, nominatim, 2);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const days: NonNullable<SpotHours["days"]> = [];
    for (let i = 0; i < 7; i++) {
      const start = new Date(today);
      start.setDate(today.getDate() + i);
      const end = new Date(start);
      end.setDate(start.getDate() + 1);
      const intervals = (oh.getOpenIntervals(start, end) as [Date, Date][]).map(
        ([from, to]) => [from.toISOString(), to.toISOString()] as [string, string],
      );
      days.push({ date: start.toISOString(), intervals });
    }
    const next = oh.getNextChange(now) as Date | undefined;
    return {
      ...posted,
      status: "ok",
      openNow: oh.getState(now),
      nextChange: next?.toISOString(),
      days,
    };
  } catch (e) {
    // Unusual syntax, or holidays without a known country: show the posted text instead
    logger.warn("Couldn't evaluate opening_hours", { value: place.openingHours, error: String(e) });
    return posted;
  } finally {
    // env values are strings, so assigning undefined would store "undefined"
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  }
}

/**
 * Opening hours for a spot, from OpenStreetMap. Callable by signed-in users.
 * The matched OSM place is cached in Firestore (places/{spotKey}) for 30 days,
 * so each spot reaches the public Overpass API about once a month at most.
 *
 * concurrency: 1 because evaluateHours switches the process time zone per
 * request; one request at a time per instance keeps that safe.
 */
export const getSpotHours = onCall(
  { concurrency: 1, maxInstances: 5, timeoutSeconds: 120 },
  async (request): Promise<SpotHours> => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in to see hours.");
    }
    const spot = parseRequest(request.data);
    const key = `${spot.latitude.toFixed(4)},${spot.longitude.toFixed(4)}`;
    const ref = getFirestore().doc(`places/${key}`);

    const cached = (await ref.get()).data();
    let place: OsmPlace | null;
    if (cached && typeof cached.fetchedAtMs === "number" && Date.now() - cached.fetchedAtMs < REFRESH_MS) {
      place = (cached.osm as OsmPlace | null) ?? null;
    } else {
      place = await findOsmPlace(spot);
      await ref.set({ osm: place, spotName: spot.name, fetchedAtMs: Date.now() });
    }

    if (!place) return { status: "no_hours" };
    return evaluateHours(place, spot);
  },
);

// exported for local testing
export { findOsmPlace };
