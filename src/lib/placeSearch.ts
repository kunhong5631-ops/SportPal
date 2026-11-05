import { LngLat } from "../types/map";

// Mapbox Search Box API, /forward endpoint (one request per search, POIs included).
// Mapbox only permits temporary use of these results, so we use them to move the
// map; the coordinates we store come from the pin the user confirms.
const ENDPOINT = "https://api.mapbox.com/search/searchbox/v1/forward";

export interface PlaceResult {
  id: string;
  name: string;
  address?: string;
  coordinates: LngLat;
}

interface SearchBoxFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    mapbox_id: string;
    name: string;
    full_address?: string;
    place_formatted?: string;
  };
}

export async function searchPlaces(
  text: string,
  proximity: LngLat | null,
  signal?: AbortSignal,
): Promise<PlaceResult[]> {
  const params: Record<string, string> = {
    q: text.trim(),
    limit: "6",
    language: "en",
    access_token: process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? "",
  };
  if (proximity) params.proximity = `${proximity[0]},${proximity[1]}`;
  const queryString = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");

  const res = await fetch(`${ENDPOINT}?${queryString}`, { signal });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const json: { features?: SearchBoxFeature[] } = await res.json();

  return (json.features ?? []).map((f) => ({
    id: f.properties.mapbox_id,
    name: f.properties.name,
    address: f.properties.full_address ?? f.properties.place_formatted,
    coordinates: f.geometry.coordinates,
  }));
}
