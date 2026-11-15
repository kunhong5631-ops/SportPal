import { StyleSheet, Text, View } from "react-native";
import { Game } from "../../types/game";
import { LngLat } from "../../types/map";
import { Tournament } from "../../types/tournament";
import { COLORS } from "../../utils/constants";
import { distanceKm, toPoint } from "../../utils/geo";
import { SpotActivity } from "../../utils/spotActivity";
import TournamentCard from "../tournaments/TournamentCard";
import BottomSheet from "../ui/BottomSheet";
import GameCard from "./GameCard";
import SpotActivityBadge from "./SpotActivityBadge";

interface GameListBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onDismissed?: () => void;
  title: string;
  subtitle?: string;
  /** Shown when the list is for a single spot */
  activity?: SpotActivity;
  games: Game[];
  tournaments: Tournament[];
  now: number;
  userLocation: LngLat | null;
  currentUid?: string;
  emptyText?: string;
  onSelectGame: (game: Game) => void;
  onSelectTournament: (tournament: Tournament) => void;
}

type Item =
  | { kind: "game"; startTime: string; game: Game }
  | { kind: "tournament"; startTime: string; tournament: Tournament };

export default function GameListBottomSheet({
  visible,
  onClose,
  onDismissed,
  title,
  subtitle,
  activity,
  games,
  tournaments,
  now,
  userLocation,
  currentUid,
  emptyText = "Nothing scheduled here yet.",
  onSelectGame,
  onSelectTournament,
}: GameListBottomSheetProps) {
  const items: Item[] = [
    ...games.map((game) => ({ kind: "game" as const, startTime: game.startTime, game })),
    ...tournaments.map((tournament) => ({
      kind: "tournament" as const,
      startTime: tournament.startTime,
      tournament,
    })),
  ].sort((a, b) => a.startTime.localeCompare(b.startTime));

  const distanceTo = (p: { latitude: number; longitude: number }) =>
    userLocation ? distanceKm(toPoint(userLocation), p) : null;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onDismissed={onDismissed}
      headerLeft={
        <View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      }
    >
      {activity && (
        <View style={styles.activity}>
          <SpotActivityBadge activity={activity} />
        </View>
      )}
      {items.length === 0 ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : (
        items.map((item) =>
          item.kind === "game" ? (
            <GameCard
              key={`g-${item.game.id}`}
              game={item.game}
              now={now}
              distanceKm={distanceTo(item.game)}
              currentUid={currentUid}
              onPress={() => onSelectGame(item.game)}
            />
          ) : (
            <TournamentCard
              key={`t-${item.tournament.id}`}
              tournament={item.tournament}
              now={now}
              distanceKm={distanceTo(item.tournament)}
              onPress={() => onSelectTournament(item.tournament)}
            />
          ),
        )
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "700", color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  activity: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    marginBottom: 4,
  },
  empty: {
    textAlign: "center",
    color: COLORS.textFaint,
    paddingVertical: 32,
    fontSize: 14,
  },
});
