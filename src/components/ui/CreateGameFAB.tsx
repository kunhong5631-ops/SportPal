import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../utils/constants";

interface CreateGameFABProps {
  bottom: number;
  onCreateGame: () => void;
  onCreateTournament: () => void;
}

/** "+" button that expands into "Host a game" / "Organize a tournament". */
export default function CreateGameFAB({
  bottom,
  onCreateGame,
  onCreateTournament,
}: CreateGameFABProps) {
  const [open, setOpen] = useState(false);

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <>
      {open && (
        <Pressable
          style={styles.dismissOverlay}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close menu"
        />
      )}
      <View style={[styles.column, { bottom }]} pointerEvents="box-none">
        {open && (
          <>
            <MenuItem
              icon="trophy"
              label="Organize a tournament"
              onPress={() => choose(onCreateTournament)}
            />
            <MenuItem
              icon="basketball"
              label="Host a game"
              onPress={() => choose(onCreateGame)}
            />
          </>
        )}
        <Pressable
          style={[styles.fab, open && styles.fabOpen]}
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel={open ? "Close create menu" : "Create"}
        >
          <Ionicons name={open ? "close" : "add"} size={28} color={COLORS.white} />
        </Pressable>
      </View>
    </>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
}: {
  icon: "trophy" | "basketball";
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={styles.menuItem}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={styles.menuLabel}>{label}</Text>
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={18} color={COLORS.primary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dismissOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  column: {
    position: "absolute",
    right: 16,
    alignItems: "flex-end",
    gap: 12,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  fabOpen: { backgroundColor: COLORS.dark },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  menuLabel: { fontSize: 14, fontWeight: "600", color: COLORS.text },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
});
