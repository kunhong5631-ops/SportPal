import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BracketMatch, BracketRound, TournamentTeam } from "../../types/tournament";
import { roundLabel } from "../../utils/bracket";
import { COLORS } from "../../utils/constants";

interface BracketViewProps {
  bracket: BracketRound[];
  teams: TournamentTeam[];
  myTeamId?: string;
  /** When set, tapping a team in a ready match reports it as the winner */
  onPickWinner?: (match: BracketMatch, winnerId: string) => void;
}

export default function BracketView({
  bracket,
  teams,
  myTeamId,
  onPickWinner,
}: BracketViewProps) {
  const teamName = (id: string | null) =>
    id ? (teams.find((t) => t.id === id)?.name ?? "TBD") : "TBD";

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
    >
      {bracket.map((round) => (
        <View key={round.roundIndex} style={styles.column}>
          <Text style={styles.roundLabel}>
            {roundLabel(round.roundIndex, bracket.length)}
          </Text>
          <View style={styles.matches}>
            {round.matches.map((match) => {
              const isBye =
                round.roundIndex === 0 && (!match.teamAId || !match.teamBId);
              const ready = !!match.teamAId && !!match.teamBId && !match.winnerId;
              const canPick = ready && !!onPickWinner;
              return (
                <View key={match.id} style={[styles.match, ready && styles.matchReady]}>
                  {[match.teamAId, match.teamBId].map((teamId, i) => {
                    const won = !!teamId && match.winnerId === teamId;
                    const lost = !!match.winnerId && !!teamId && !won;
                    return (
                      <Pressable
                        key={i}
                        disabled={!canPick || !teamId}
                        onPress={() => teamId && onPickWinner?.(match, teamId)}
                        style={[
                          styles.slot,
                          won && styles.slotWon,
                          teamId === myTeamId && styles.slotMine,
                        ]}
                        accessibilityRole={canPick ? "button" : undefined}
                        accessibilityHint={canPick ? "Mark as winner" : undefined}
                      >
                        <Text
                          style={[
                            styles.slotText,
                            !teamId && styles.slotTbd,
                            lost && styles.slotLost,
                          ]}
                          numberOfLines={1}
                        >
                          {isBye && !teamId ? "Bye" : teamName(teamId)}
                        </Text>
                        {won && <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, gap: 20 },
  column: { width: 150, gap: 8 },
  roundLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  matches: { flex: 1, justifyContent: "space-around", gap: 16 },
  match: {
    gap: 4,
    padding: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "transparent",
  },
  matchReady: { borderColor: COLORS.primary, borderStyle: "dashed" },
  slot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  slotWon: { backgroundColor: COLORS.successSoft },
  slotMine: { borderWidth: 1.5, borderColor: COLORS.primary },
  slotText: { flexShrink: 1, fontSize: 13, fontWeight: "600", color: COLORS.text },
  slotTbd: { color: COLORS.textFaint, fontWeight: "500" },
  slotLost: { color: COLORS.textFaint, textDecorationLine: "line-through" },
});
