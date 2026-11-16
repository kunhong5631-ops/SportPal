import * as Location from "expo-location";
import { useSyncExternalStore } from "react";
import { LngLat } from "../types/map";

// Shared across screens so the map, distance labels and spot picker
// all agree on where the user is without each asking the OS.
let currentLocation: LngLat | null = null;
const listeners = new Set<() => void>();

function setLocation(coords: Location.LocationObjectCoords) {
  currentLocation = [coords.longitude, coords.latitude];
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/**
 * Asks for permission if needed and resolves with the best quick fix:
 * a recent cached position when available (instant), otherwise a fresh one.
 * Resolves null if permission is denied or no fix arrives in time.
 */
export async function locateUser(): Promise<LngLat | null> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;

    const lastKnown = await Location.getLastKnownPositionAsync({
      maxAge: 5 * 60 * 1000,
    });
    const fresh = Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    if (lastKnown) {
      setLocation(lastKnown.coords);
      // refine in the background
      fresh.then((pos) => setLocation(pos.coords)).catch(() => {});
      return currentLocation;
    }

    const pos = await withTimeout(fresh, 8000);
    if (pos) setLocation(pos.coords);
    return currentLocation;
  } catch (e) {
    console.warn("Could not get user location", e);
    return currentLocation;
  }
}

/**
 * Instant best guess for showing the map without waiting on GPS: the last
 * known position of any age (or null). A fresh fix is requested in the
 * background and updates useUserLocation() when it arrives.
 */
export async function quickLocateUser(): Promise<LngLat | null> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      .then((pos) => setLocation(pos.coords))
      .catch(() => {});
    const lastKnown = await Location.getLastKnownPositionAsync();
    if (lastKnown && !currentLocation) setLocation(lastKnown.coords);
    return currentLocation;
  } catch (e) {
    console.warn("Could not get user location", e);
    return currentLocation;
  }
}

export function useUserLocation(): LngLat | null {
  return useSyncExternalStore(subscribe, () => currentLocation);
}
