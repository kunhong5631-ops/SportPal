import { router } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "../src/components/ui/Button";
import Chip from "../src/components/ui/Chip";
import ScreenHeader from "../src/components/ui/ScreenHeader";
import TextField from "../src/components/ui/TextField";
import { useAuth } from "../src/store/AuthContext";
import { Sport } from "../src/types/game";
import {
  COLORS,
  SPORT_COLORS,
  SPORT_ICONS,
  SPORT_LABELS,
  SPORTS,
} from "../src/utils/constants";
import { showError } from "../src/utils/errors";

const MAX_BIO = 160;

export default function EditProfileScreen() {
  const { profile, updateProfile } = useAuth();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(profile?.displayName ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [sports, setSports] = useState<Sport[]>(profile?.favoriteSports ?? []);
  const [saving, setSaving] = useState(false);

  const nameError =
    name.trim().length < 2 ? "Name must be at least 2 characters." : null;

  const toggleSport = (sport: Sport) =>
    setSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );

  const handleSave = async () => {
    if (nameError) return;
    setSaving(true);
    try {
      await updateProfile({
        displayName: name.trim(),
        bio: bio.trim(),
        favoriteSports: sports,
      });
      router.back();
    } catch (e) {
      showError("Couldn't save profile", e);
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.container}>
      <ScreenHeader title="Edit profile" bordered />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={40}
          autoComplete="name"
          error={name.length > 0 ? nameError : null}
        />
        <TextField
          label="Bio"
          placeholder="Weekend hooper, always down for doubles…"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={MAX_BIO}
          style={styles.bio}
          hint={`${bio.length}/${MAX_BIO}`}
        />
        <View style={styles.section}>
          <Text style={styles.label}>Favorite sports</Text>
          <View style={styles.wrap}>
            {SPORTS.map((s) => (
              <Chip
                key={s}
                label={SPORT_LABELS[s]}
                icon={SPORT_ICONS[s]}
                color={SPORT_COLORS[s]}
                selected={sports.includes(s)}
                onPress={() => toggleSport(s)}
              />
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Button
          title="Save"
          onPress={handleSave}
          loading={saving}
          disabled={!!nameError}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  content: { padding: 20, gap: 18 },
  bio: { minHeight: 90, textAlignVertical: "top" },
  section: { gap: 8 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface,
  },
});
