import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tournament, TournamentStatus } from "../../types/tournament";
import { COLORS, SPORT_LABELS } from "../../utils/constants";
import { formatWhen } from "../../utils/formatDate";
import { formatDistance } from "../../utils/geo";
import Pill from "../ui/Pill";

export const TOURNAMENT_STATUS_META: Record<
  TournamentStatus,
  { label: string; color: string; background: string }
> = {
  registering: {
    label: "Registering",
    color: COLORS.primary,
    background: COLORS.primarySoft,
  },
  teams_assigned: {
    label: "Teams set",
    color: COLORS.primary,
    background: COLORS.primarySoft,
  },
  in_progress: { label: "In progress", color: "#7C3AED", background: "#EDE9FE" },
  completed: {
    label: "Completed",
    color: COLORS.textMuted,
    background: COLORS.surface,
  },
};

export function formatTeamFormat(teamSize: number): string {
  return `${teamSize}v${teamSize}`;
}

interface TournamentCardProps {
  tournament: Tournament;
  now: number;
  distanceKm?: number | null;
  onPress: () => void;
}

export default function TournamentCard({
  tournament,
  now,
  distanceKm,
  onPress,
}: TournamentCardProps) {
  const meta = TOURNAMENT_STATUS_META[tournament.status];
  const details = [
    formatWhen(tournament.startTime, now),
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
      <View style={styles.icon}>
        <MaterialCommunityIcons name="trophy" size={20} color={COLORS.white} />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {tournament.title}
          </Text>
          <Pill label={meta.label} color={meta.color} background={meta.background} />
        </View>
        <Text style={styles.details} numberOfLines={1}>
          {details}
        </Text>
        <Text style={styles.subtle} numberOfLines={1}>
          {SPORT_LABELS[tournament.sport]} {formatTeamFormat(tournament.teamSize)} ·{" "}
          {tournament.participantIds.length}/{tournament.maxParticipants} players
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
    backgroundColor: COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: COLORS.text },
  details: { fontSize: 13, color: COLORS.textSecondary },
  subtle: { fontSize: 12, color: COLORS.textMuted },
});
