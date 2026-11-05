import { Linking, Platform } from "react-native";
import { LngLat, MapBounds } from "../types/map";

interface Point {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export function toPoint([longitude, latitude]: LngLat): Point {
  return { latitude, longitude };
}

/** Great-circle distance (haversine) */
export function distanceKm(a: Point, b: Point): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number): string {
  const miles = km * 0.621371;
  if (miles < 0.1) return "< 0.1 mi";
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

export function isWithinBounds(point: Point, bounds: MapBounds): boolean {
  const lngs = [bounds.ne[0], bounds.sw[0]];
  const lats = [bounds.ne[1], bounds.sw[1]];
  return (
    point.longitude >= Math.min(...lngs) &&
    point.longitude <= Math.max(...lngs) &&
    point.latitude >= Math.min(...lats) &&
    point.latitude <= Math.max(...lats)
  );
}

/** Groups points that are effectively the same spot (~11m precision) */
export function spotKey(point: Point): string {
  return `${point.latitude.toFixed(4)},${point.longitude.toFixed(4)}`;
}

export function openDirections(point: Point, label: string) {
  const { latitude: lat, longitude: lng } = point;
  const name = encodeURIComponent(label);
  const nativeUrl = Platform.select({
    ios: `http://maps.apple.com/?daddr=${lat},${lng}&q=${name}`,
    default: `geo:${lat},${lng}?q=${lat},${lng}(${name})`,
  });
  Linking.openURL(nativeUrl).catch(() =>
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    ),
  );
}
