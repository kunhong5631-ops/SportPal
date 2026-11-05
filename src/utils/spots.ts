import { Game } from "../types/game";
import { Tournament } from "../types/tournament";
import { spotKey } from "./geo";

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
