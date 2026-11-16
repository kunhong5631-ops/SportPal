import { Game } from "../types/game";
import { Tournament } from "../types/tournament";
import { distanceKm, spotKey } from "./geo";

/** Everything happening at one physical spot, shown as a single map marker. */
export interface SpotGroup {
  key: string;
  latitude: number;
  longitude: number;
  locationName: string;
  games: Game[];
  tournaments: Tournament[];
}

export function groupBySpot(
  games: Game[],
  tournaments: Tournament[],
): SpotGroup[] {
  const groups = new Map<string, SpotGroup>();
  const groupFor = (item: Game | Tournament) => {
    const key = spotKey(item);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        latitude: item.latitude,
        longitude: item.longitude,
        locationName: item.locationName,
        games: [],
        tournaments: [],
      };
      groups.set(key, group);
    }
    return group;
  };

  for (const game of games) groupFor(game).games.push(game);
  for (const t of tournaments) groupFor(t).tournaments.push(t);

  for (const group of groups.values()) {
    group.games.sort((a, b) => a.startTime.localeCompare(b.startTime));
    group.tournaments.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  return [...groups.values()];
}

/** Several nearby spots shown as one marker at the current zoom. */
export interface SpotCluster extends SpotGroup {
  /** Keys of the spots merged into this marker */
  memberKeys: string[];
  /** Farthest member from the marker, in km */
  spanKm: number;
}

// Pins closer than this on screen would overlap, so they merge
const CLUSTER_RADIUS_PX = 40;

/** Approximate ground distance one screen point covers at a Mapbox zoom level */
function metersPerPoint(zoom: number, latitude: number): number {
  return (78271.517 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;
}

/** Combines spots into one group (all their games and tournaments). */
export function mergeSpots(groups: SpotGroup[]): SpotGroup | null {
  if (groups.length === 0) return null;
  const [first] = groups;
  const names = [...new Set(groups.map((g) => g.locationName))];
  return {
    key: first.key,
    latitude: first.latitude,
    longitude: first.longitude,
    locationName: names.length === 1 ? names[0] : `${names[0]} & nearby`,
    games: groups
      .flatMap((g) => g.games)
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    tournaments: groups
      .flatMap((g) => g.tournaments)
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
  };
}

/**
 * Merges spots whose pins would overlap on screen at this zoom. Busiest spots
 * anchor clusters first, so each marker sits on a real, popular location.
 */
export function clusterSpots(groups: SpotGroup[], zoom: number): SpotCluster[] {
  const size = (g: SpotGroup) => g.games.length + g.tournaments.length;
  const ordered = [...groups].sort((a, b) => size(b) - size(a) || a.key.localeCompare(b.key));
  const clusters: { anchor: SpotGroup; members: SpotGroup[]; spanKm: number }[] = [];

  for (const group of ordered) {
    const radiusKm = (CLUSTER_RADIUS_PX * metersPerPoint(zoom, group.latitude)) / 1000;
    let best: (typeof clusters)[number] | null = null;
    let bestKm = Infinity;
    for (const c of clusters) {
      const km = distanceKm(c.anchor, group);
      if (km <= radiusKm && km < bestKm) {
        best = c;
        bestKm = km;
      }
    }
    if (best) {
      best.members.push(group);
      best.spanKm = Math.max(best.spanKm, bestKm);
    } else {
      clusters.push({ anchor: group, members: [group], spanKm: 0 });
    }
  }

  return clusters.map(({ anchor, members, spanKm }) => ({
    ...mergeSpots([anchor, ...members.filter((m) => m !== anchor)])!,
    memberKeys: members.map((m) => m.key),
    spanKm,
  }));
}
