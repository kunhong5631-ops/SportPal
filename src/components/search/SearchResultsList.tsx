import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Game } from "../../types/game";
import { LngLat } from "../../types/map";
import { Tournament } from "../../types/tournament";
import { COLORS, SPORT_LABELS } from "../../utils/constants";
import { distanceKm, toPoint } from "../../utils/geo";
import GameCard from "../games/GameCard";
import TournamentCard from "../tournaments/TournamentCard";

interface SearchResultsListProps {
  games: Game[];
  tournaments: Tournament[];
  query: string;
  now: number;
  userLocation: LngLat | null;
  currentUid?: string;
  onSelectGame: (game: Game) => void;
  onSelectTournament: (tournament: Tournament) => void;
}

type Result = { key: string; startTime: string; km: number | null } & (
  | { kind: "game"; game: Game }
  | { kind: "tournament"; tournament: Tournament }
);

const NEARBY_MILES = 25;
const NEARBY_KM = NEARBY_MILES / 0.621371;

function matches(q: string, fields: (string | undefined)[]) {
  return fields.some((f) => f?.toLowerCase().includes(q));
}

/**
 * Upcoming games and tournaments matching the search. With a known location,
 * results are sorted nearest first and limited to NEARBY_MILES, with the rest
 * one tap away; without it, they're sorted by start time.
 */
export default function SearchResultsList({
  games,
  tournaments,
  query,
  now,
  userLocation,
  currentUid,
  onSelectGame,
  onSelectTournament,
}: SearchResultsListProps) {
  const [showFarther, setShowFarther] = useState(false);
  const q = query.trim().toLowerCase();
  const distanceTo = (p: { latitude: number; longitude: number }) =>
    userLocation ? distanceKm(toPoint(userLocation), p) : null;

  const results: Result[] = [
    ...games
      .filter(
        (g) =>
          !q ||
          matches(q, [g.title, SPORT_LABELS[g.sport], g.locationName, g.description, ...g.tags]),
      )
      .map((game) => ({
        kind: "game" as const,
        key: `g-${game.id}`,
        startTime: game.startTime,
        km: distanceTo(game),
        game,
      })),
    ...tournaments
      .filter(
        (t) =>
          !q ||
          matches(q, [t.title, SPORT_LABELS[t.sport], t.locationName, "tournament"]),
      )
      .map((tournament) => ({
        kind: "tournament" as const,
        key: `t-${tournament.id}`,
        startTime: tournament.startTime,
        km: distanceTo(tournament),
        tournament,
      })),
  ].sort((a, b) =>
    a.km != null && b.km != null && a.km !== b.km
      ? a.km - b.km
      : a.startTime.localeCompare(b.startTime),
  );

  const nearby = results.filter((r) => r.km == null || r.km <= NEARBY_KM);
  const fartherCount = results.length - nearby.length;
  const shown = showFarther ? results : nearby;

  let emptyText = "No upcoming games yet. Host the first one!";
  if (q) emptyText = `No games match "${query.trim()}"`;
  if (fartherCount > 0) emptyText = `Nothing within ${NEARBY_MILES} miles`;

  return (
    <FlatList
      data={shown}
      keyExtractor={(item) => item.key}
      contentContainerStyle={styles.listContent}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={
        userLocation && results.length > 0 ? (
          <Text style={styles.header}>
            {showFarther ? "All results, nearest first" : `Within ${NEARBY_MILES} miles, nearest first`}
          </Text>
        ) : null
      }
      ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
      ListFooterComponent={
        fartherCount > 0 ? (
          <View style={styles.footer}>
            <Pressable
              onPress={() => setShowFarther((s) => !s)}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.footerLink}>
                {showFarther
                  ? `Only show within ${NEARBY_MILES} miles`
                  : `Show ${fartherCount} farther away`}
              </Text>
            </Pressable>
          </View>
        ) : null
      }
      renderItem={({ item }) =>
        item.kind === "game" ? (
          <GameCard
            game={item.game}
            now={now}
            distanceKm={item.km}
            currentUid={currentUid}
            onPress={() => onSelectGame(item.game)}
          />
        ) : (
          <TournamentCard
            tournament={item.tournament}
            now={now}
            distanceKm={item.km}
            onPress={() => onSelectTournament(item.tournament)}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: 16, paddingBottom: 40 },
  header: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textFaint,
    paddingTop: 8,
    paddingBottom: 4,
  },
  emptyText: {
    textAlign: "center",
    color: COLORS.textFaint,
    marginTop: 40,
    fontSize: 14,
  },
  footer: { alignItems: "center", paddingVertical: 20 },
  footerLink: { fontSize: 14, fontWeight: "600", color: COLORS.primary },
});
