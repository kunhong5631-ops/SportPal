import { FlatList, StyleSheet, Text } from "react-native";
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

type Result =
  | { kind: "game"; key: string; startTime: string; game: Game }
  | { kind: "tournament"; key: string; startTime: string; tournament: Tournament };

function matches(q: string, fields: (string | undefined)[]) {
  return fields.some((f) => f?.toLowerCase().includes(q));
}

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
  const q = query.trim().toLowerCase();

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
        tournament,
      })),
  ].sort((a, b) => a.startTime.localeCompare(b.startTime));

  const distanceTo = (p: { latitude: number; longitude: number }) =>
    userLocation ? distanceKm(toPoint(userLocation), p) : null;

  return (
    <FlatList
      data={results}
      keyExtractor={(item) => item.key}
      contentContainerStyle={styles.listContent}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListEmptyComponent={
        <Text style={styles.emptyText}>
          {q ? `No games match "${query.trim()}"` : "No upcoming games yet. Host the first one!"}
        </Text>
      }
      renderItem={({ item }) =>
        item.kind === "game" ? (
          <GameCard
            game={item.game}
            now={now}
            distanceKm={distanceTo(item.game)}
            currentUid={currentUid}
            onPress={() => onSelectGame(item.game)}
          />
        ) : (
          <TournamentCard
            tournament={item.tournament}
            now={now}
            distanceKm={distanceTo(item.tournament)}
            onPress={() => onSelectTournament(item.tournament)}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: 16, paddingBottom: 40 },
  emptyText: {
    textAlign: "center",
    color: COLORS.textFaint,
    marginTop: 40,
    fontSize: 14,
  },
});
