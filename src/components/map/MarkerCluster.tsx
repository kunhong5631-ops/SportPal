import { SpotCluster } from "../../utils/spots";
import GameMarker from "./GameMarker";

interface MarkerClusterProps {
  groups: SpotCluster[];
  now: number;
  onSpotPress: (group: SpotCluster) => void;
}

// Spots whose pins would overlap at the current zoom share one marker with a
// count badge (see clusterSpots). Mapbox recommends staying under ~100
// MarkerViews at a time, which clustering also helps with.
export default function MarkerCluster({
  groups,
  now,
  onSpotPress,
}: MarkerClusterProps) {
  return (
    <>
      {groups.map((group) => (
        <GameMarker
          key={group.key}
          group={group}
          now={now}
          onPress={() => onSpotPress(group)}
        />
      ))}
    </>
  );
}
