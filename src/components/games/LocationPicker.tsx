import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useUserLocation } from "../../hooks/useUserLocation";
import { LngLat, SpotLocation } from "../../types/map";
import { COLORS, DEFAULT_CENTER } from "../../utils/constants";
import { distanceKm, formatDistance, spotKey, toPoint } from "../../utils/geo";
import MapLocationPicker from "./MapLocationPicker";

interface LocationPickerProps {
  value: SpotLocation | null;
  onChange: (spot: SpotLocation | null) => void;
  /** Spots already used by games/tournaments, offered as one-tap picks */
  knownSpots: SpotLocation[];
}

const MAX_SUGGESTIONS = 5;

export default function LocationPicker({
  value,
  onChange,
  knownSpots,
}: LocationPickerProps) {
  const userLocation = useUserLocation();
  const [mapOpen, setMapOpen] = useState(false);

  const unique = new Map<string, SpotLocation>();
  for (const spot of knownSpots) unique.set(spotKey(spot), spot);
  const suggestions = [...unique.values()]
    .map((spot) => ({
      spot,
      km: userLocation ? distanceKm(toPoint(userLocation), spot) : null,
    }))
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0))
    .slice(0, MAX_SUGGESTIONS);

  const nearest = suggestions[0]?.spot;
  const mapStart: LngLat =
    userLocation ??
    (nearest ? [nearest.longitude, nearest.latitude] : DEFAULT_CENTER);

  return (
    <View>
      {value ? (
        <View style={styles.selectedCard}>
          <Ionicons name="location" size={20} color={COLORS.primary} />
          <Text style={styles.selectedName} numberOfLines={2}>
            {value.name}
          </Text>
          <Pressable onPress={() => onChange(null)} hitSlop={8}>
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Pressable
            style={styles.mapButton}
            onPress={() => setMapOpen(true)}
            accessibilityRole="button"
          >
            <Ionicons name="map-outline" size={20} color={COLORS.primary} />
            <Text style={styles.mapButtonText}>Pick a spot on the map</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textFaint} />
          </Pressable>

          {suggestions.length > 0 && (
            <>
              <Text style={styles.subLabel}>Popular spots</Text>
              <View style={styles.list}>
                {suggestions.map(({ spot, km }) => (
                  <Pressable
                    key={spotKey(spot)}
                    style={styles.spotRow}
                    onPress={() => onChange(spot)}
                  >
                    <Ionicons name="location-outline" size={18} color={COLORS.textMuted} />
                    <Text style={styles.spotName} numberOfLines={1}>
                      {spot.name}
                    </Text>
                    {km != null && (
                      <Text style={styles.spotDistance}>{formatDistance(km)}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </>
      )}

      {mapOpen && (
        <MapLocationPicker
          initialCenter={mapStart}
          onCancel={() => setMapOpen(false)}
          onConfirm={(spot) => {
            setMapOpen(false);
            onChange(spot);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  selectedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
  },
  selectedName: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.text },
  link: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  mapButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mapButtonText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.primary },
  subLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textFaint,
    marginTop: 12,
    marginBottom: 4,
  },
  list: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  spotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  spotName: { flex: 1, fontSize: 14, color: COLORS.text },
  spotDistance: { fontSize: 12, color: COLORS.textMuted },
});
