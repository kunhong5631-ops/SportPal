import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import Avatar from "../ui/Avatar";

interface PlayerRosterProps {
  playerIds: string[];
  profiles: Map<string, UserProfile>;
  hostId?: string;
  currentUid?: string;
  openSlots?: number;
  /** Tapping someone else (e.g. to report or block them) */
  onPressPlayer?: (uid: string, name: string) => void;
}

const MAX_OPEN_SLOTS_SHOWN = 3;

/** Horizontal row of who's playing, plus empty seats still available. */
export default function PlayerRoster({
  playerIds,
  profiles,
  hostId,
  currentUid,
  openSlots = 0,
  onPressPlayer,
}: PlayerRosterProps) {
  // Host first, then you, then everyone else in join order
  const ordered = [...playerIds].sort(
    (a, b) =>
      Number(b === hostId) - Number(a === hostId) ||
      Number(b === currentUid) - Number(a === currentUid),
  );
  const hiddenSlots = Math.max(0, openSlots - MAX_OPEN_SLOTS_SHOWN);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {ordered.map((uid) => {
        const profile = profiles.get(uid);
        const name =
          uid === currentUid
            ? "You"
            : (profile?.displayName.split(" ")[0] ?? "Player");
        const fullName = profile?.displayName ?? "Player";
        return (
          <Pressable
            key={uid}
            style={styles.player}
            disabled={!onPressPlayer || uid === currentUid}
            onPress={() => onPressPlayer?.(uid, fullName)}
          >
            <Avatar
              profile={
                profile ?? {
                  avatarType: "initials",
                  displayName: "?",
                  avatarColor: COLORS.textFaint,
                }
              }
              size={44}
            />
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {uid === hostId && <Text style={styles.host}>Host</Text>}
          </Pressable>
        );
      })}
      {Array.from({ length: Math.min(openSlots, MAX_OPEN_SLOTS_SHOWN) }, (_, i) => (
        <View key={`open-${i}`} style={styles.player}>
          <View style={styles.openSlot}>
            <Text style={styles.openSlotText}>
              {i === MAX_OPEN_SLOTS_SHOWN - 1 && hiddenSlots > 0
                ? `+${hiddenSlots + 1}`
                : "+"}
            </Text>
          </View>
          <Text style={[styles.name, styles.openName]}>Open</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 14, paddingVertical: 4 },
  player: { alignItems: "center", width: 54 },
  name: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  host: { fontSize: 10, fontWeight: "700", color: COLORS.primary },
  openSlot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.textFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  openSlotText: { fontSize: 13, fontWeight: "700", color: COLORS.textFaint },
  openName: { color: COLORS.textFaint },
});
