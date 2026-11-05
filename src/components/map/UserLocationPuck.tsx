import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
} from "react-native";
import { locateUser } from "../../hooks/useUserLocation";
import { LngLat } from "../../types/map";
import { COLORS } from "../../utils/constants";

interface UserLocationPuckProps {
  bottom: number;
  onLocate: (coords: LngLat) => void;
}

/** "Center on me" button. */
export default function UserLocationPuck({
  bottom,
  onLocate,
}: UserLocationPuckProps) {
  const [locating, setLocating] = useState(false);

  const handlePress = async () => {
    setLocating(true);
    const coords = await locateUser();
    setLocating(false);
    if (coords) {
      onLocate(coords);
      return;
    }
    Alert.alert(
      "Location unavailable",
      "Allow location access to see games near you.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ],
    );
  };

  return (
    <Pressable
      style={[styles.fab, { bottom }]}
      onPress={handlePress}
      disabled={locating}
      accessibilityRole="button"
      accessibilityLabel="Center map on my location"
    >
      {locating ? (
        <ActivityIndicator color={COLORS.text} />
      ) : (
        <Ionicons name="locate" size={22} color={COLORS.text} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
});
