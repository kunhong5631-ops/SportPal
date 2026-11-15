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
  // What kinds of events are here: each sport, plus "tournament"
  const kinds = new Set<string>(group.games.map((g) => g.sport));
  if (group.tournaments.length > 0) kinds.add("tournament");
  const mixed = kinds.size > 1;
  const firstGame = group.games[0];

  let color: string = COLORS.gold;
  let icon: SportIconName = "trophy";
  let iconColor: string = COLORS.white;
  if (mixed) {
    // Neutral pin so a mixed spot doesn't look like it's all one sport
    color = MIXED_PIN_COLOR;
    icon = "account-group";
    iconColor = COLORS.primary;
  } else if (firstGame) {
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
      // bottom-center: the pin's tip sits exactly on the spot
      anchor={{ x: 0.5, y: 1 }}
      allowOverlap
      allowOverlapWithPuck
    >
      <Pressable
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${group.locationName}: ${count} event${count > 1 ? "s" : ""}`}
        style={[styles.marker, allFull && styles.dimmed]}
      >
        {/* Teardrop: a circle with one square corner, rotated so that corner points down */}
        <View
          style={[
            styles.drop,
            { backgroundColor: color },
            isLive && styles.livePin,
          ]}
        />
        <View style={styles.iconWrap} pointerEvents="none">
          <MaterialCommunityIcons name={icon} size={17} color={iconColor} />
        </View>
        {count > 1 && (
          <View style={[styles.countBadge, mixed && styles.countBadgeMixed]}>
            <Text style={styles.countText}>{count}</Text>
          </View>
        )}
      </Pressable>
    </Mapbox.MarkerView>
  );
}

// Head diameter. Rotating the square 45° puts its sharp corner half a
// diagonal below the head's center, which sets the marker's height.
const PIN = 32;
// Light blue for spots with a mix of sports; the blue icon carries the contrast
const MIXED_PIN_COLOR = "#DBEAFE";
const MARKER_HEIGHT = Math.ceil(PIN / 2 + (PIN / 2) * Math.SQRT2);

const styles = StyleSheet.create({
  marker: { width: PIN, height: MARKER_HEIGHT },
  drop: {
    position: "absolute",
    top: 0,
    left: 0,
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    borderBottomLeftRadius: 0,
    transform: [{ rotate: "-45deg" }],
    borderWidth: 3,
    borderColor: COLORS.white,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  // Over the round head, unrotated so the icon stays upright
  iconWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    width: PIN,
    height: PIN,
    alignItems: "center",
    justifyContent: "center",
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
  // matches the mixed pin's blue icon
  countBadgeMixed: { backgroundColor: COLORS.primary },
  countText: { color: COLORS.white, fontSize: 10, fontWeight: "800" },
});
