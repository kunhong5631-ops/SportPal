import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Mapbox from "../../lib/mapbox";
import { getGameStatus } from "../../utils/gameStatus";
import {
  COLORS,
  SPORT_COLORS,
  SPORT_ICONS,
  SportIconName,
} from "../../utils/constants";
import { SpotGroup } from "../../utils/spots";

interface GameMarkerProps {
  group: SpotGroup;
  now: number;
  onPress: () => void;
}

/**
 * One marker per spot. MarkerView renders a real, re-tappable RN view
 * (PointAnnotation stays "selected" and ignores a second tap on the same pin).
 */
export default function GameMarker({ group, now, onPress }: GameMarkerProps) {
  const count = group.games.length + group.tournaments.length;
  const firstGame = group.games[0];

  let color: string = COLORS.gold;
  let icon: SportIconName = "trophy";
  if (firstGame && group.tournaments.length === 0) {
    color = SPORT_COLORS[firstGame.sport];
    icon = SPORT_ICONS[firstGame.sport];
  }

  const statuses = group.games.map((g) => getGameStatus(g, now));
  const isLive = statuses.includes("live");
  const allFull =
    group.tournaments.length === 0 &&
    statuses.every((s) => s === "full");

  return (
    <Mapbox.MarkerView
      coordinate={[group.longitude, group.latitude]}
      anchor={{ x: 0.5, y: 0.5 }}
      allowOverlap
      allowOverlapWithPuck
    >
      <Pressable
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${group.locationName}: ${count} event${count > 1 ? "s" : ""}`}
        style={allFull && styles.dimmed}
      >
        <View
          style={[
            styles.pin,
            { backgroundColor: color },
            isLive && styles.livePin,
          ]}
        >
          <MaterialCommunityIcons name={icon} size={16} color={COLORS.white} />
        </View>
        {count > 1 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{count}</Text>
          </View>
        )}
      </Pressable>
    </Mapbox.MarkerView>
  );
}

const styles = StyleSheet.create({
  pin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  livePin: { borderColor: "#A78BFA" },
  dimmed: { opacity: 0.55 },
  countBadge: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COLORS.dark,
    borderWidth: 1.5,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: { color: COLORS.white, fontSize: 10, fontWeight: "800" },
});
