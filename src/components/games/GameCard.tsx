import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Game } from "../../types/game";
import { COLORS, SPORT_COLORS, SPORT_ICONS } from "../../utils/constants";
import { formatWhen } from "../../utils/formatDate";
import { GAME_STATUS_META, getGameStatus } from "../../utils/gameStatus";
import { formatDistance } from "../../utils/geo";
import Pill from "../ui/Pill";

interface GameCardProps {
  game: Game;
  now: number;
  distanceKm?: number | null;
  currentUid?: string;
  onPress: () => void;
}

export default function GameCard({
  game,
  now,
  distanceKm,
  currentUid,
  onPress,
}: GameCardProps) {
  const status = getGameStatus(game, now);
  const meta = GAME_STATUS_META[status];
  const color = SPORT_COLORS[game.sport];
  const role =
    currentUid && game.createdBy === currentUid
      ? "Hosting"
      : currentUid && game.participantIds.includes(currentUid)
        ? "Joined"
        : null;

  const details = [
    formatWhen(game.startTime, now),
    distanceKm != null ? formatDistance(distanceKm) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={[styles.icon, { backgroundColor: color }]}>
        <MaterialCommunityIcons
          name={SPORT_ICONS[game.sport]}
          size={20}
          color={COLORS.white}
        />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {game.title}
          </Text>
          <Pill label={meta.label} color={meta.color} background={meta.background} />
        </View>
        <Text style={styles.details} numberOfLines={1}>
          {details}
        </Text>
        <Text style={styles.subtle} numberOfLines={1}>
          {game.locationName} · {game.participantIds.length}/{game.playersNeeded} players
          {role ? <Text style={styles.role}>  ·  {role}</Text> : null}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  pressed: { opacity: 0.6 },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: COLORS.text },
  details: { fontSize: 13, color: COLORS.textSecondary },
  subtle: { fontSize: 12, color: COLORS.textMuted },
  role: { color: COLORS.primary, fontWeight: "700" },
});
