import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import { getPresetById } from "../../utils/presetAvatars";

interface AvatarProps {
  profile: Pick<
    UserProfile,
    "avatarType" | "photoURL" | "presetId" | "avatarColor" | "displayName"
  >;
  size?: number;
}

export default function Avatar({ profile, size = 40 }: AvatarProps) {
  const dimensionStyle = { width: size, height: size, borderRadius: size / 2 };

  if (profile.avatarType === "photo" && profile.photoURL) {
    return (
      <Image
        source={{ uri: profile.photoURL }}
        style={[styles.base, dimensionStyle]}
        contentFit="cover"
        transition={150}
        accessibilityLabel={profile.displayName}
      />
    );
  }

  if (profile.avatarType === "preset" && profile.presetId) {
    const preset = getPresetById(profile.presetId);
    return (
      <View
        style={[styles.base, dimensionStyle, { backgroundColor: preset.color }]}
      >
        <Text style={{ fontSize: size * 0.5 }}>{preset.emoji}</Text>
      </View>
    );
  }

  // fallback: initials
  return (
    <View
      style={[
        styles.base,
        dimensionStyle,
        { backgroundColor: profile.avatarColor ?? COLORS.primary },
      ]}
    >
      <Text style={[styles.initialsText, { fontSize: size * 0.4 }]}>
        {profile.displayName?.trim()[0]?.toUpperCase() ?? "?"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initialsText: {
    color: COLORS.white,
    fontWeight: "700",
  },
});
