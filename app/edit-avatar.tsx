import { Ionicons } from "@expo/vector-icons";
import {
  getDownloadURL,
  getStorage,
  putFile,
  ref,
} from "@react-native-firebase/storage";
import * as ImagePicker from "expo-image-picker";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "../src/components/ui/Avatar";
import Button from "../src/components/ui/Button";
import ScreenHeader from "../src/components/ui/ScreenHeader";
import { useAuth } from "../src/store/AuthContext";
import { COLORS } from "../src/utils/constants";
import { showError } from "../src/utils/errors";
import { PRESET_AVATARS } from "../src/utils/presetAvatars";

export default function EditAvatarScreen() {
  const { profile, updateProfile, user } = useAuth();
  const insets = useSafeAreaInsets();
  const [uploading, setUploading] = useState(false);

  const handlePickPhoto = async () => {
    // The system photo picker needs no library permission for images
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !user) return;

    setUploading(true);
    try {
      const storageRef = ref(getStorage(), `avatars/${user.uid}.jpg`);
      // The picker re-encodes edited images as JPEG
      await putFile(storageRef, result.assets[0].uri, { contentType: "image/jpeg" });
      const photoURL = await getDownloadURL(storageRef);
      await updateProfile({ avatarType: "photo", photoURL });
    } catch (e) {
      showError("Couldn't upload photo", e);
    } finally {
      setUploading(false);
    }
  };

  const select = (updates: Parameters<typeof updateProfile>[0]) =>
    updateProfile(updates).catch((e) => showError("Couldn't update avatar", e));

  if (!profile) return null;

  const usingInitials = profile.avatarType === "initials" || (
    profile.avatarType === "photo" && !profile.photoURL
  );

  return (
    <View style={styles.container}>
      <ScreenHeader title="Profile picture" bordered />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={styles.current}>
          <Avatar profile={profile} size={112} />
        </View>

        <Button
          title="Upload a photo"
          icon="image-outline"
          onPress={handlePickPhoto}
          loading={uploading}
        />
        {profile.photoURL && profile.avatarType !== "photo" && (
          <Button
            title="Use my uploaded photo"
            variant="secondary"
            onPress={() => select({ avatarType: "photo" })}
            style={styles.spaced}
          />
        )}

        <Text style={styles.sectionLabel}>Or pick one</Text>
        <View style={styles.grid}>
          <Option
            selected={usingInitials}
            onPress={() => select({ avatarType: "initials" })}
            label="Initials"
          >
            <Avatar profile={{ ...profile, avatarType: "initials" }} size={64} />
          </Option>
          {PRESET_AVATARS.map((preset) => (
            <Option
              key={preset.id}
              selected={
                profile.avatarType === "preset" && profile.presetId === preset.id
              }
              onPress={() => select({ avatarType: "preset", presetId: preset.id })}
            >
              <View style={[styles.preset, { backgroundColor: preset.color }]}>
                <Text style={styles.presetEmoji}>{preset.emoji}</Text>
              </View>
            </Option>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Option({
  selected,
  onPress,
  label,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  label?: string;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.option, selected && styles.optionSelected]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      {children}
      {selected && (
        <View style={styles.check}>
          <Ionicons name="checkmark" size={14} color={COLORS.white} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  content: { padding: 20 },
  current: { alignItems: "center", marginBottom: 24 },
  spaced: { marginTop: 10 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
    marginTop: 28,
    marginBottom: 12,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  option: {
    padding: 3,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionSelected: { borderColor: COLORS.primary },
  preset: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  presetEmoji: { fontSize: 28 },
  check: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
