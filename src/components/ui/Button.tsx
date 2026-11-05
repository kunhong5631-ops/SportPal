import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
import { COLORS } from "../../utils/constants";

type Variant = "primary" | "secondary" | "danger" | "dark" | "outline";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
  disabled?: boolean;
  size?: "md" | "sm";
  style?: StyleProp<ViewStyle>;
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: COLORS.primary, fg: COLORS.white, border: COLORS.primary },
  secondary: { bg: COLORS.surface, fg: COLORS.text, border: COLORS.surface },
  danger: { bg: COLORS.dangerSoft, fg: COLORS.danger, border: COLORS.dangerSoft },
  dark: { bg: COLORS.dark, fg: COLORS.white, border: COLORS.dark },
  outline: { bg: COLORS.white, fg: COLORS.primary, border: COLORS.border },
};

export default function Button({
  title,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  size = "md",
  style,
}: ButtonProps) {
  const colors = VARIANTS[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === "sm" && styles.small,
        { backgroundColor: colors.bg, borderColor: colors.border },
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <>
          {icon && (
            <Ionicons
              name={icon}
              size={size === "sm" ? 16 : 18}
              color={colors.fg}
            />
          )}
          <Text
            style={[
              styles.text,
              size === "sm" && styles.smallText,
              { color: colors.fg },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  small: { minHeight: 38, paddingHorizontal: 14, borderRadius: 10 },
  text: { fontSize: 16, fontWeight: "700" },
  smallText: { fontSize: 14 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
});
