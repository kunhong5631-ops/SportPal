import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import Avatar from "./Avatar";

interface ProfileButtonProps {
  profile: UserProfile | null;
}

export default function ProfileButton({ profile }: ProfileButtonProps) {
  return (
    <Pressable
      style={styles.button}
      onPress={() => router.push("/profile")}
      accessibilityRole="button"
      accessibilityLabel="Your profile"
    >
      {profile ? (
        <Avatar profile={profile} size={40} />
      ) : (
        <Ionicons name="person" size={20} color={COLORS.textFaint} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
});
