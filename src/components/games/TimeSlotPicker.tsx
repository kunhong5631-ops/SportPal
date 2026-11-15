import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../utils/constants";
import { addDays, formatTime, isSameDay, startOfDay } from "../../utils/formatDate";

interface TimeSlotPickerProps {
  value: string | null; // ISO start time
  onChange: (iso: string | null) => void;
  /** Time ranges (ms) already taken by conflicting games, flagged so hosts can avoid clashes */
  busyRanges?: { start: number; end: number }[];
  /** Length of the game being scheduled, used to test overlap with busyRanges */
  durationMinutes?: number;
  /** Explains the "Busy" label; shown only when there are busy ranges */
  busyHint?: string;
  daysAhead?: number;
}

const FIRST_SLOT_HOUR = 6; // 6:00 AM
const LAST_SLOT_HOUR = 22; // 10:00 PM
const SLOT_MINUTES = 30;
const MIN_LEAD_MS = 10 * 60 * 1000;
const MINUTE = 60 * 1000;

function slotsForDay(day: Date, now: number): Date[] {
  const slots: Date[] = [];
  for (let h = FIRST_SLOT_HOUR; h <= LAST_SLOT_HOUR; h++) {
    for (let m = 0; m < 60; m += SLOT_MINUTES) {
      if (h === LAST_SLOT_HOUR && m > 0) break;
      const slot = new Date(day);
      slot.setHours(h, m, 0, 0);
      if (slot.getTime() - now >= MIN_LEAD_MS) slots.push(slot);
    }
  }
  return slots;
}

export default function TimeSlotPicker({
  value,
  onChange,
  busyRanges = [],
  durationMinutes = 60,
  busyHint,
  daysAhead = 14,
}: TimeSlotPickerProps) {
  const [now] = useState(() => Date.now());
  const days = Array.from({ length: daysAhead }, (_, i) =>
    addDays(startOfDay(new Date(now)), i),
  );
  const [dayIndex, setDayIndex] = useState(() => {
    if (value) {
      const i = days.findIndex((d) => isSameDay(d, new Date(value)));
      if (i >= 0) return i;
    }
    // Late at night there's nothing left today, so start on tomorrow
    return slotsForDay(days[0], now).length > 0 ? 0 : 1;
  });

  const slots = slotsForDay(days[dayIndex], now);
  // Busy when [slot, slot + duration) overlaps a taken range
  const isBusy = (slotStart: number) => {
    const slotEnd = slotStart + durationMinutes * MINUTE;
    return busyRanges.some((r) => slotStart < r.end && slotEnd > r.start);
  };

  const selectDay = (index: number) => {
    setDayIndex(index);
    if (!value) return;
    // Keep the same time of day on the new date when it's available
    const prev = new Date(value);
    const moved = new Date(days[index]);
    moved.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
    const valid = slotsForDay(days[index], now).some(
      (s) => s.getTime() === moved.getTime(),
    );
    onChange(valid ? moved.toISOString() : null);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {days.map((day, i) => {
          const selected = i === dayIndex;
          const disabled = slotsForDay(day, now).length === 0;
          return (
            <Pressable
              key={day.toISOString()}
              onPress={() => selectDay(i)}
              disabled={disabled}
              style={[
                styles.dayChip,
                selected && styles.selected,
                disabled && styles.disabled,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
            >
              <Text style={[styles.dayTop, selected && styles.selectedText]}>
                {i === 0
                  ? "Today"
                  : day.toLocaleDateString([], { weekday: "short" })}
              </Text>
              <Text style={[styles.dayBottom, selected && styles.selectedText]}>
                {day.toLocaleDateString([], { month: "short", day: "numeric" })}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {slots.map((slot) => {
          const iso = slot.toISOString();
          const selected = value === iso;
          const busy = isBusy(slot.getTime());
          return (
            <Pressable
              key={iso}
              onPress={() => onChange(iso)}
              style={[styles.timeChip, selected && styles.selected]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityHint={busy ? busyHint : undefined}
            >
              <Text style={[styles.timeText, selected && styles.selectedText]}>
                {formatTime(slot)}
              </Text>
              {busy && (
                <Text style={[styles.busyText, selected && styles.selectedText]}>
                  Busy
                </Text>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      {busyRanges.length > 0 && busyHint ? (
        <Text style={styles.hint}>{busyHint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  row: { gap: 8 },
  dayChip: {
    width: 64,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: "center",
  },
  dayTop: { fontSize: 12, fontWeight: "700", color: COLORS.text },
  dayBottom: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  timeChip: {
    minWidth: 76,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: "center",
  },
  timeText: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  busyText: { fontSize: 10, fontWeight: "700", color: COLORS.warning, marginTop: 2 },
  selected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  selectedText: { color: COLORS.white },
  disabled: { opacity: 0.4 },
  hint: { fontSize: 11, color: COLORS.textFaint },
});
