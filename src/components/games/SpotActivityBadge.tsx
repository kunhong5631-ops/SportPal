import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../utils/constants";
import { SpotActivity } from "../../utils/spotActivity";

interface SpotActivityBadgeProps {
  activity: SpotActivity;
}

/** "● Busy now — 2 games, 18 players on now · next at 6:00 PM" */
export default function SpotActivityBadge({ activity }: SpotActivityBadgeProps) {
  return (
    <View style={styles.row} accessibilityLabel={`${activity.label}. ${activity.detail}`}>
      <View style={[styles.dot, { backgroundColor: activity.color }]} />
      <Text style={styles.text}>
        <Text style={[styles.label, { color: activity.color }]}>{activity.label}</Text>
        <Text style={styles.detail}>  {activity.detail}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flexShrink: 1, fontSize: 13 },
  label: { fontWeight: "700" },
  detail: { color: COLORS.textMuted },
});
