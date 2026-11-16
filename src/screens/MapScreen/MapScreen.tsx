import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CreateGameForm from "../../components/games/CreateGameForm";
import GameDetailsSheet from "../../components/games/GameDetailsSheet";
import GameListBottomSheet from "../../components/games/GameListBottomSheet";
import GameMapView, { MapViewHandle } from "../../components/map/MapView";
import MarkerCluster from "../../components/map/MarkerCluster";
import UserLocationPuck from "../../components/map/UserLocationPuck";
import SearchBar from "../../components/search/SearchBar";
import SearchResultsList from "../../components/search/SearchResultsList";
import SportFilterBar from "../../components/search/SportFilterBar";
import CreateTournamentForm from "../../components/tournaments/CreateTournamentForm";
import CreateGameFAB from "../../components/ui/CreateGameFAB";
import ProfileButton from "../../components/ui/ProfileButton";
import { useGames, useTournaments } from "../../hooks/useGames";
import { useNow } from "../../hooks/useNow";
import { quickLocateUser, useUserLocation } from "../../hooks/useUserLocation";
import { useAuth } from "../../store/AuthContext";
import { Game, Sport } from "../../types/game";
import { LngLat, MapBounds, SpotLocation } from "../../types/map";
import { Tournament } from "../../types/tournament";
import { COLORS, DEFAULT_CENTER, DEFAULT_ZOOM } from "../../utils/constants";
import { isGameOver } from "../../utils/gameStatus";
import { distanceKm, isWithinBounds, toPoint } from "../../utils/geo";
import { gamesNearSpot, getSpotActivity } from "../../utils/spotActivity";
import { clusterSpots, groupBySpot, mergeSpots, SpotCluster } from "../../utils/spots";

type Sheet = "details" | "list" | "createGame" | "createTournament" | null;

// A cluster this tight is one place: tapping it lists what's there
const SAME_PLACE_KM = 0.15;
// Past this zoom, tapping any cluster lists it rather than zooming further
const MAX_CLUSTER_ZOOM = 16;
// How long after opening the map a GPS fix may still re-center it
const FIX_WAIT_MS = 15 * 1000;

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { user, profile, blockedUserIds } = useAuth();
  const now = useNow();
  const userLocation = useUserLocation();
  const { items: games, loading: gamesLoading, error: gamesError } = useGames();
  const { items: tournaments } = useTournaments();
  const { gameId: linkedGameId } = useLocalSearchParams<{ gameId?: string }>();

  const mapRef = useRef<MapViewHandle>(null);
  const [initialCenter, setInitialCenter] = useState<LngLat | null>(null);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [selectedSport, setSelectedSport] = useState<Sport | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchActive, setSearchActive] = useState(false);

  // Only one sheet (modal) is shown at a time. Switching sheets waits for the
  // current one to finish closing; stacking modals misbehaves on iOS.
  const [sheet, setSheet] = useState<Sheet>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  // Spots in the list sheet (one marker's worth); null = everything in view
  const [listSpotKeys, setListSpotKeys] = useState<string[] | null>(null);
  const afterDismiss = useRef<(() => void) | null>(null);
  const handledLink = useRef<string | null>(null);

  // Show the map right away from the last known position (or the default
  // area) instead of waiting seconds for GPS; glide over once a fix arrives.
  const awaitingFix = useRef(true);
  useEffect(() => {
    let cancelled = false;
    quickLocateUser().then((coords) => {
      if (!cancelled) setInitialCenter(coords ?? DEFAULT_CENTER);
    });
    // After this, the user is likely exploring the map; don't move it on them
    const stopWaiting = setTimeout(() => {
      awaitingFix.current = false;
    }, FIX_WAIT_MS);
    return () => {
      cancelled = true;
      clearTimeout(stopWaiting);
    };
  }, []);

  useEffect(() => {
    if (!awaitingFix.current || !initialCenter || !userLocation) return;
    // The cached position may match where the map opened while a fresher
    // fix is still coming, so keep waiting until there's a real move to make
    if (distanceKm(toPoint(initialCenter), toPoint(userLocation)) > 0.3) {
      awaitingFix.current = false;
      mapRef.current?.flyTo(userLocation);
    }
  }, [initialCenter, userLocation]);

  const selectedGame = games.find((g) => g.id === selectedGameId) ?? null;
  // A selected game can vanish (host cancelled it); treat that as no sheet
  const activeSheet: Sheet =
    sheet === "details" && !selectedGame ? null : sheet;

  // Hosted by someone you've blocked → hidden everywhere on the map and in search
  const visibleGames = games.filter(
    (g) =>
      !isGameOver(g, now) &&
      (!selectedSport || g.sport === selectedSport) &&
      !blockedUserIds.includes(g.createdBy),
  );
  const visibleTournaments = tournaments.filter(
    (t) =>
      t.status !== "completed" &&
      (!selectedSport || t.sport === selectedSport) &&
      !blockedUserIds.includes(t.createdBy),
  );
  const spots = groupBySpot(visibleGames, visibleTournaments);
  // Merge pins that would overlap on screen at the current zoom
  const clusters = clusterSpots(spots, zoom);
  const spotsInView = bounds
    ? spots.filter((s) => isWithinBounds(s, bounds))
    : spots;
  const gamesInView = spotsInView.flatMap((s) => s.games);
  const tournamentsInView = spotsInView.flatMap((s) => s.tournaments);
  const listSpot = listSpotKeys
    ? mergeSpots(spots.filter((sp) => listSpotKeys.includes(sp.key)))
    : null;
  const knownSpots: SpotLocation[] = [...games, ...tournaments].map((x) => ({
    name: x.locationName,
    latitude: x.latitude,
    longitude: x.longitude,
  }));

  const closeSheetThen = (next: () => void) => {
    if (activeSheet) {
      afterDismiss.current = next;
      setSheet(null);
    } else {
      next();
    }
  };

  const handleDismissed = () => {
    const next = afterDismiss.current;
    afterDismiss.current = null;
    next?.();
  };

  const openGame = (game: Game, flyTo = false) => {
    if (flyTo) mapRef.current?.flyTo([game.longitude, game.latitude]);
    closeSheetThen(() => {
      setSelectedGameId(game.id);
      setSheet("details");
    });
  };

  const openTournament = (tournament: Tournament) =>
    closeSheetThen(() =>
      router.push({
        pathname: "/tournament/[tournamentId]",
        params: { tournamentId: tournament.id },
      }),
    );

  const openList = (spotKeys: string[] | null) =>
    closeSheetThen(() => {
      setListSpotKeys(spotKeys);
      setSheet("list");
    });

  const handleSpotPress = (cluster: SpotCluster) => {
    Keyboard.dismiss();
    const total = cluster.games.length + cluster.tournaments.length;
    if (total === 1) {
      if (cluster.games[0]) openGame(cluster.games[0]);
      else if (cluster.tournaments[0]) openTournament(cluster.tournaments[0]);
      return;
    }
    // Effectively one place (or zoomed far in): list everything there.
    // Spread across an area: zoom in so the pins separate.
    if (cluster.spanKm <= SAME_PLACE_KM || zoom >= MAX_CLUSTER_ZOOM) {
      openList(cluster.memberKeys);
    } else {
      mapRef.current?.flyTo([cluster.longitude, cluster.latitude], Math.min(zoom + 2, MAX_CLUSTER_ZOOM));
    }
  };

  const closeSearch = () => {
    Keyboard.dismiss();
    setSearchActive(false);
    setSearchQuery("");
  };

  // Deep link from a shared game: sportpals://?gameId=...
  useEffect(() => {
    if (!linkedGameId || handledLink.current === linkedGameId) return;
    if (!initialCenter || gamesLoading) return;
    handledLink.current = linkedGameId;
    const game = games.find((g) => g.id === linkedGameId);
    if (!game || isGameOver(game, Date.now())) {
      Alert.alert("Game unavailable", "That game has ended or was cancelled.");
      return;
    }
    mapRef.current?.flyTo([game.longitude, game.latitude]);
    setSelectedGameId(game.id);
    setSheet("details");
  }, [linkedGameId, initialCenter, gamesLoading, games]);

  if (!initialCenter) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Finding games near you…</Text>
      </View>
    );
  }

  const nothingScheduled =
    !gamesLoading && visibleGames.length === 0 && visibleTournaments.length === 0;
  const summary = nothingScheduled
    ? selectedSport
      ? "No games for this sport yet"
      : "No games yet. Host the first one!"
    : gamesInView.length + tournamentsInView.length === 0
      ? "Nothing in this area"
      : [
          gamesInView.length > 0 ? plural(gamesInView.length, "game") : null,
          tournamentsInView.length > 0
            ? plural(tournamentsInView.length, "tournament")
            : null,
        ]
          .filter(Boolean)
          .join(" · ") + " in view";

  return (
    <View style={styles.container}>
      <GameMapView
        ref={mapRef}
        initialCenter={initialCenter}
        showUserLocation={!!userLocation}
        // just above the system navigation bar, below the "games in view" pill
        ornamentBottom={insets.bottom + 4}
        onIdle={(state) => {
          setBounds(state.bounds);
          setZoom(state.zoom);
        }}
      >
        <MarkerCluster groups={clusters} now={now} onSpotPress={handleSpotPress} />
      </GameMapView>

      <View
        style={[styles.listButtonWrap, { bottom: insets.bottom + 30 }]}
        pointerEvents="box-none"
      >
        <Pressable
          style={styles.listButton}
          onPress={() =>
            nothingScheduled ? setSheet("createGame") : openList(null)
          }
          accessibilityRole="button"
        >
          {gamesLoading ? (
            <ActivityIndicator size="small" color={COLORS.text} />
          ) : (
            <Ionicons
              name={nothingScheduled ? "add-circle-outline" : "list"}
              size={18}
              color={COLORS.text}
            />
          )}
          <Text style={styles.listButtonText} numberOfLines={1}>
            {gamesLoading ? "Loading games…" : summary}
          </Text>
        </Pressable>
      </View>

      <UserLocationPuck
        bottom={insets.bottom + 100}
        onLocate={(coords) => mapRef.current?.flyTo(coords)}
      />

      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8 },
          searchActive && styles.topBarSearching,
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={() => setSearchActive(true)}
              onCancel={closeSearch}
              isActive={searchActive}
            />
          </View>
          {!searchActive && <ProfileButton profile={profile} />}
        </View>

        {searchActive ? (
          <View style={styles.flex}>
            <SearchResultsList
              games={visibleGames}
              tournaments={visibleTournaments}
              query={searchQuery}
              now={now}
              userLocation={userLocation}
              currentUid={user?.uid}
              onSelectGame={(game) => {
                closeSearch();
                openGame(game, true);
              }}
              onSelectTournament={(t) => {
                closeSearch();
                openTournament(t);
              }}
            />
          </View>
        ) : (
          <>
            <SportFilterBar
              selectedSport={selectedSport}
              onSelectSport={setSelectedSport}
            />
            {gamesError && (
              <View style={styles.errorBanner}>
                <Ionicons name="cloud-offline-outline" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>
                  Couldn&apos;t load games. Check your connection.
                </Text>
              </View>
            )}
          </>
        )}
      </View>

      {/* After the top bar so its dimmed overlay covers everything */}
      {!searchActive && (
        <CreateGameFAB
          bottom={insets.bottom + 24}
          onCreateGame={() => setSheet("createGame")}
          onCreateTournament={() => setSheet("createTournament")}
        />
      )}

      <GameDetailsSheet
        visible={activeSheet === "details"}
        game={selectedGame}
        onClose={() => setSheet(null)}
        onDismissed={handleDismissed}
      />
      <GameListBottomSheet
        visible={activeSheet === "list"}
        onClose={() => setSheet(null)}
        onDismissed={handleDismissed}
        title={listSpot ? listSpot.locationName : "In this area"}
        subtitle={
          listSpot
            ? [
                listSpot.games.length ? plural(listSpot.games.length, "game") : null,
                listSpot.tournaments.length
                  ? plural(listSpot.tournaments.length, "tournament")
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")
            : "Sorted by start time"
        }
        // Busyness counts every sport at the spot, not just the current filter
        activity={
          listSpot ? getSpotActivity(gamesNearSpot(games, listSpot), now) : undefined
        }
        games={listSpot ? listSpot.games : gamesInView}
        tournaments={listSpot ? listSpot.tournaments : tournamentsInView}
        now={now}
        userLocation={userLocation}
        currentUid={user?.uid}
        emptyText="Nothing scheduled here. Pan the map or host a game!"
        onSelectGame={(game) => openGame(game, true)}
        onSelectTournament={openTournament}
      />
      <CreateGameForm
        visible={activeSheet === "createGame"}
        onClose={() => setSheet(null)}
        onCreated={(game) => openGame(game, true)}
        existingGames={games}
        knownSpots={knownSpots}
      />
      <CreateTournamentForm
        visible={activeSheet === "createTournament"}
        onClose={() => setSheet(null)}
        onCreated={(tournamentId) =>
          router.push({
            pathname: "/tournament/[tournamentId]",
            params: { tournamentId },
          })
        }
        knownSpots={knownSpots}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  centered: { alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { fontSize: 14, color: COLORS.textMuted },
  flex: { flex: 1 },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    gap: 8,
  },
  topBarSearching: { bottom: 0, backgroundColor: COLORS.white },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.dangerSoft,
  },
  errorText: { flex: 1, fontSize: 13, color: COLORS.danger },
  listButtonWrap: {
    position: "absolute",
    left: 16,
    right: 96,
    alignItems: "flex-start",
  },
  listButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  listButtonText: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: COLORS.text },
});
