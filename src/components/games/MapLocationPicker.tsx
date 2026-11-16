import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDebounce } from "../../hooks/useDebounce";
import { locateUser, useUserLocation } from "../../hooks/useUserLocation";
import Mapbox from "../../lib/mapbox";
import { PlaceResult, searchPlaces } from "../../lib/placeSearch";
import { LngLat, SpotLocation } from "../../types/map";
import { COLORS } from "../../utils/constants";
import GameMapView, { MapViewHandle } from "../map/MapView";
import Button from "../ui/Button";
import TextField from "../ui/TextField";

interface MapLocationPickerProps {
  initialCenter: LngLat;
  onCancel: () => void;
  onConfirm: (spot: SpotLocation) => void;
}

const PIN_SIZE = 44;

/**
 * Full-screen map with a fixed center pin. Search moves the map; the saved
 * coordinates are wherever the user leaves the pin.
 */
export default function MapLocationPicker({
  initialCenter,
  onCancel,
  onConfirm,
}: MapLocationPickerProps) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapViewHandle>(null);
  const centerRef = useRef<LngLat>(initialCenter);
  const skipSearchFor = useRef<string | null>(null);
  const userLocation = useUserLocation();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query.trim(), 350);
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    if (debouncedQuery.length < 2 || debouncedQuery === skipSearchFor.current) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    searchPlaces(debouncedQuery, centerRef.current, controller.signal)
      .then((found) => {
        setResults(found);
        setSearchError(found.length === 0 ? "No places found." : null);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        console.warn("Place search failed", e);
        setSearchError("Search isn't available right now.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });
    return () => controller.abort();
  }, [debouncedQuery]);

  const selectResult = (place: PlaceResult) => {
    skipSearchFor.current = place.name;
    setQuery(place.name);
    setResults([]);
    setSearchError(null);
    if (!name.trim()) setName(place.name);
    Keyboard.dismiss();
    mapRef.current?.flyTo(place.coordinates, 16);
  };

  const recenterOnUser = async () => {
    const coords = await locateUser();
    if (coords) mapRef.current?.flyTo(coords, 16);
  };

  const confirm = () => {
    const [longitude, latitude] = centerRef.current;
    onConfirm({ name: name.trim(), latitude, longitude });
  };

  const showDropdown =
    query.trim().length >= 2 && (results.length > 0 || !!searchError || searching);

  return (
    <Modal
      visible
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <View style={styles.mapArea}>
          <GameMapView
            ref={mapRef}
            initialCenter={initialCenter}
            initialZoom={15}
            styleURL={Mapbox.StyleURL.Street}
            showUserLocation={!!userLocation}
            inModal
            // the bottom card overlaps the map's last 20px
            ornamentBottom={28}
            onIdle={(state) => {
              centerRef.current = state.center;
            }}
          />
          <View pointerEvents="none" style={styles.pinOverlay}>
            <Ionicons
              name="location-sharp"
              size={PIN_SIZE}
              color={COLORS.danger}
              style={styles.pin}
            />
          </View>

          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <View style={styles.searchRow}>
              <Pressable
                onPress={onCancel}
                hitSlop={10}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color={COLORS.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search parks, gyms, courts…"
                  placeholderTextColor={COLORS.textFaint}
                  value={query}
                  onChangeText={(text) => {
                    skipSearchFor.current = null;
                    setQuery(text);
                  }}
                  returnKeyType="search"
                  autoCorrect={false}
                />
                {searching && <ActivityIndicator size="small" />}
              </View>
            </View>
            {showDropdown && (
              <View style={styles.dropdown}>
                {results.map((place) => (
                  <Pressable
                    key={place.id}
                    style={styles.resultRow}
                    onPress={() => selectResult(place)}
                  >
                    <Ionicons name="location-outline" size={18} color={COLORS.textMuted} />
                    <View style={styles.resultText}>
                      <Text style={styles.resultName} numberOfLines={1}>
                        {place.name}
                      </Text>
                      {place.address ? (
                        <Text style={styles.resultAddress} numberOfLines={1}>
                          {place.address}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ))}
                {results.length === 0 && searchError ? (
                  <Text style={styles.searchError}>{searchError}</Text>
                ) : null}
              </View>
            )}
          </View>

          <Pressable
            style={styles.locateButton}
            onPress={recenterOnUser}
            accessibilityRole="button"
            accessibilityLabel="Center on my location"
          >
            <Ionicons name="locate" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <View style={[styles.card, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={styles.hint}>
            Move the map so the pin sits on the court or field.
          </Text>
          <TextField
            label="Spot name"
            placeholder="e.g. Thornden Park courts"
            value={name}
            onChangeText={setName}
            maxLength={60}
            returnKeyType="done"
          />
          <Button title="Use this spot" onPress={confirm} disabled={!name.trim()} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const shadow = {
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.15,
  shadowRadius: 6,
  elevation: 5,
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.white },
  mapArea: { flex: 1 },
  pinOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  // lift the icon so its tip, not its middle, marks the map center
  pin: { marginBottom: PIN_SIZE },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 12 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    ...shadow,
  },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.text, padding: 0 },
  dropdown: {
    marginTop: 8,
    marginLeft: 52,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    overflow: "hidden",
    ...shadow,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  resultText: { flex: 1 },
  resultName: { fontSize: 14, fontWeight: "600", color: COLORS.text },
  resultAddress: { fontSize: 12, color: COLORS.textMuted, marginTop: 1 },
  searchError: { padding: 12, fontSize: 13, color: COLORS.textMuted },
  locateButton: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  card: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -20,
  },
  hint: { fontSize: 13, color: COLORS.textMuted },
});
