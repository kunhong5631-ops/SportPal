import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";
import { COLORS } from "../../utils/constants";
import { openDirections } from "../../utils/geo";

interface DirectionsButtonProps {
  spot: { latitude: number; longitude: number };
  label: string;
}

/** Opens the phone's maps app with directions to the spot. */
export default function DirectionsButton({ spot, label }: DirectionsButtonProps) {
  return (
    <Pressable
      onPress={() => openDirections(spot, label)}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Directions to ${label}`}
    >
      <Ionicons name="navigate-outline" size={14} color={COLORS.primary} />
      <Text style={styles.text}>Get directions</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    // clear separation from the hours/activity lines above
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pressed: { backgroundColor: COLORS.surface },
  text: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
});
