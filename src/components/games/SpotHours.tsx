import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { fetchSpotHours, SpotHours as Hours } from "../../lib/placeHours";
import { COLORS } from "../../utils/constants";
import { formatDayLabel, formatTime } from "../../utils/formatDate";

interface SpotHoursProps {
  spot: { name: string; latitude: number; longitude: number };
}

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "loaded"; hours: Hours }
  | { kind: "error"; message: string };

const DAY_MS = 24 * 60 * 60 * 1000;

function errorText(e: unknown): string {
  const code = String((e as { code?: unknown })?.code ?? "");
  if (code.includes("unavailable") || code.includes("resource-exhausted")) {
    return "OpenStreetMap is busy right now.";
  }
  return "Couldn't load hours.";
}

/** "closes 10:00 PM" / "opens tomorrow at 7:00 AM" */
function changeText(verb: "opens" | "closes", iso: string): string {
  const day = formatDayLabel(iso);
  const when = day === "Today" ? "" : `${day === "Tomorrow" ? "tomorrow" : day} `;
  return `${verb} ${when}${when ? "at " : ""}${formatTime(iso)}`;
}

/** "7:00 AM – 10:00 PM", "Open 24 hours" or "Closed" */
function describeDay(intervals: [string, string][]): string {
  if (intervals.length === 0) return "Closed";
  const [first] = intervals;
  if (intervals.length === 1 && Date.parse(first[1]) - Date.parse(first[0]) >= DAY_MS - 60 * 1000) {
    return "Open 24 hours";
  }
  return intervals.map(([from, to]) => `${formatTime(from)} – ${formatTime(to)}`).join(", ");
}

/**
 * Opening hours from OpenStreetMap, loaded when the user taps.
 * Give it a `key` per spot so the state resets when the spot changes.
 */
export default function SpotHours({ spot }: SpotHoursProps) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [expanded, setExpanded] = useState(false);

  const load = async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "loaded", hours: await fetchSpotHours(spot) });
    } catch (e) {
      console.warn("Failed to load spot hours", e);
      setState({ kind: "error", message: errorText(e) });
    }
  };

  if (state.kind === "idle") {
    return (
      <Pressable onPress={load} hitSlop={8} style={styles.row} accessibilityRole="button">
        <Ionicons name="time-outline" size={14} color={COLORS.primary} />
        <Text style={styles.link}>See opening hours</Text>
      </Pressable>
    );
  }

  if (state.kind === "loading") {
    return (
      <View style={styles.row}>
        <ActivityIndicator size="small" />
        <Text style={styles.muted}>Checking hours…</Text>
      </View>
    );
  }

  if (state.kind === "error") {
    return (
      <View style={styles.row}>
        <Text style={styles.muted}>{state.message}</Text>
        <Pressable onPress={load} hitSlop={8}>
          <Text style={styles.link}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const { hours } = state;
  // ODbL requires crediting OpenStreetMap; plain text keeps taps in the app
  const attribution = (
    <Text style={styles.attribution}>Hours from © OpenStreetMap contributors</Text>
  );

  if (hours.status === "no_hours") {
    return (
      <View style={styles.block}>
        <Text style={styles.muted}>No opening hours listed for this spot.</Text>
      </View>
    );
  }

  // Hours exist but use syntax we can't evaluate: show them as posted
  if (hours.status === "raw" || !hours.days) {
    return (
      <View style={styles.block}>
        <Text style={styles.muted}>Posted hours: {hours.raw}</Text>
        {attribution}
      </View>
    );
  }

  const summary =
    hours.openNow === true
      ? {
          text: `Open now${hours.nextChange ? ` · ${changeText("closes", hours.nextChange)}` : ""}`,
          color: COLORS.success,
        }
      : {
          text: `Closed${hours.nextChange ? ` · ${changeText("opens", hours.nextChange)}` : ""}`,
          color: COLORS.danger,
        };

  return (
    <View style={styles.block}>
      <Text style={[styles.summary, { color: summary.color }]}>{summary.text}</Text>
      <Text style={styles.muted}>Today: {describeDay(hours.days[0].intervals)}</Text>
      {expanded &&
        hours.days.map((day, i) => (
          <Text key={day.date} style={[styles.dayLine, i === 0 && styles.today]}>
            {i === 0
              ? "Today"
              : new Date(day.date).toLocaleDateString([], { weekday: "long" })}
            : {describeDay(day.intervals)}
          </Text>
        ))}
      <View style={styles.row}>
        <Pressable onPress={() => setExpanded((e) => !e)} hitSlop={8}>
          <Text style={styles.link}>{expanded ? "Hide weekly hours" : "Show weekly hours"}</Text>
        </Pressable>
      </View>
      {attribution}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  // bottom margin keeps "Get directions" (below) from catching taps meant for the hours
  block: { marginTop: 6, marginBottom: 6, gap: 2 },
  link: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  muted: { fontSize: 13, color: COLORS.textMuted },
  summary: { fontSize: 13, fontWeight: "700" },
  dayLine: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  today: { fontWeight: "700", color: COLORS.text },
  attribution: { fontSize: 11, color: COLORS.textFaint, marginTop: 4 },
});
