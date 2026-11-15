import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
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

function errorText(e: unknown): string {
  const code = String((e as { code?: unknown })?.code ?? "");
  if (code.includes("resource-exhausted")) {
    return "Hours lookups are paused for today. Try again tomorrow.";
  }
  return "Couldn't load hours.";
}

/** "opens at 7:00 AM" / "opens tomorrow at 7:00 AM" */
function opensAt(iso: string): string {
  const day = formatDayLabel(iso);
  const when = day === "Today" ? "" : `${day === "Tomorrow" ? "tomorrow" : day} `;
  return `opens ${when}at ${formatTime(iso)}`;
}

/**
 * Opening hours from Google Places, loaded only when the user taps: every
 * lookup is billed, and most people opening a game don't need the hours.
 * fetchSpotHours also reuses a spot's recent result, so re-taps are free.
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
  // Google requires crediting the source; plain text keeps every tap in the app
  const attribution = <Text style={styles.attribution}>Hours from Google Maps</Text>;

  if (hours.status !== "ok" || !hours.weekdayDescriptions) {
    return (
      <View style={styles.block}>
        <Text style={styles.muted}>
          {hours.status === "no_match"
            ? "No Google listing found for this spot."
            : "No opening hours listed for this spot."}
        </Text>
        {hours.status === "no_hours" && attribution}
      </View>
    );
  }

  // Each line starts with its English weekday name ("Monday: 7:00 AM – …")
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const todayIndex = hours.weekdayDescriptions.findIndex((line) =>
    line.startsWith(weekday),
  );
  const today = hours.weekdayDescriptions[todayIndex]?.replace(/^[^:]+:\s*/, "");
  const closedDown =
    hours.businessStatus === "CLOSED_TEMPORARILY"
      ? "Temporarily closed"
      : hours.businessStatus === "CLOSED_PERMANENTLY"
        ? "Permanently closed"
        : null;

  let summary: { text: string; color: string } | null = null;
  if (closedDown) {
    summary = { text: closedDown, color: COLORS.danger };
  } else if (hours.openNow === true) {
    summary = {
      text: `Open now${hours.nextCloseTime ? ` · closes ${formatTime(hours.nextCloseTime)}` : ""}`,
      color: COLORS.success,
    };
  } else if (hours.openNow === false) {
    summary = {
      text: `Closed${hours.nextOpenTime ? ` · ${opensAt(hours.nextOpenTime)}` : ""}`,
      color: COLORS.danger,
    };
  }

  return (
    <View style={styles.block}>
      {summary && (
        <Text style={[styles.summary, { color: summary.color }]}>{summary.text}</Text>
      )}
      {today ? <Text style={styles.muted}>Today: {today}</Text> : null}
      {expanded &&
        hours.weekdayDescriptions.map((line, i) => (
          <Text key={line} style={[styles.dayLine, i === todayIndex && styles.today]}>
            {line}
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
