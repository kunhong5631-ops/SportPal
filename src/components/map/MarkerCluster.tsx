import { SpotGroup } from "../../utils/spots";
import GameMarker from "./GameMarker";

interface MarkerClusterProps {
  groups: SpotGroup[];
  now: number;
  onSpotPress: (group: SpotGroup) => void;
}

// Games at the same spot share one marker with a count badge; tapping it
// lists them. (Mapbox recommends staying under ~100 MarkerViews at a time.)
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
