import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, SportIconName } from "../../utils/constants";

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Background when selected (also tints the icon when not selected) */
  color?: string;
  icon?: SportIconName;
  /** Small second line, e.g. "2 games" under a time slot */
  caption?: string;
  removable?: boolean;
  /** Adds a shadow so the chip reads over the map */
  floating?: boolean;
  disabled?: boolean;
}

export default function Chip({
  label,
  selected = false,
  onPress,
  color = COLORS.dark,
  icon,
  caption,
  removable = false,
  floating = false,
  disabled = false,
}: ChipProps) {
  const fg = selected ? COLORS.white : COLORS.textSecondary;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.chip,
        floating && styles.floating,
        selected && { backgroundColor: color, borderColor: color },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.row}>
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={15}
            color={selected ? COLORS.white : color}
          />
        )}
        <Text style={[styles.label, { color: fg }]}>{label}</Text>
        {removable && (
          <Ionicons name="close" size={14} color={selected ? COLORS.white : COLORS.textFaint} />
        )}
      </View>
      {caption ? (
        <Text style={[styles.caption, selected && { color: COLORS.white }]}>
          {caption}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
  },
  floating: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { fontSize: 13, fontWeight: "600" },
  caption: { fontSize: 10, color: COLORS.warning, fontWeight: "600", marginTop: 2 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.75 },
});
