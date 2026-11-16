import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AddScorekeeperSheet from "../../src/components/tournaments/AddScorekeeperSheet";
import SpotHours from "../../src/components/games/SpotHours";
import BracketView from "../../src/components/tournaments/BracketView";
import RegisterTeamModal from "../../src/components/tournaments/RegisterTeamModal";
import ReportScoreSheet from "../../src/components/tournaments/ReportScoreSheet";
import {
  formatTeamFormat,
  TOURNAMENT_STATUS_META,
} from "../../src/components/tournaments/TournamentCard";
import Button from "../../src/components/ui/Button";
import Chip from "../../src/components/ui/Chip";
import Pill from "../../src/components/ui/Pill";
import ScreenHeader from "../../src/components/ui/ScreenHeader";
import { useModeration } from "../../src/hooks/useModeration";
import { useNow } from "../../src/hooks/useNow";
import { useUserProfiles } from "../../src/hooks/useUserProfiles";
import {
  deleteTournament,
  joinTournamentSolo,
  leaveTournament,
  removeScorekeeper,
  reportMatchScore,
  startTournament,
  subscribeToTournament,
} from "../../src/lib/tournaments";
import { useAuth } from "../../src/store/AuthContext";
import { BracketMatch, Tournament } from "../../src/types/tournament";
import { getChampion, MIN_TEAMS } from "../../src/utils/bracket";
import { COLORS, SPORT_LABELS } from "../../src/utils/constants";
import { showError } from "../../src/utils/errors";
import { formatDayLabel, formatRelative, formatTime } from "../../src/utils/formatDate";
import DirectionsButton from "../../src/components/games/DirectionsButton";
import { countTeams } from "../../src/utils/teamAssignment";

type Busy = "join" | "leave" | "start" | "cancel" | null;

export default function TournamentScreen() {
  const { tournamentId } = useLocalSearchParams<{ tournamentId: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const now = useNow();
  // undefined while loading, null if it doesn't exist (or was cancelled)
  const [tournament, setTournament] = useState<Tournament | null | undefined>(undefined);
  const [teamModalVisible, setTeamModalVisible] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [scoringMatch, setScoringMatch] = useState<BracketMatch | null>(null);
  const [scorekeeperSheetVisible, setScorekeeperSheetVisible] = useState(false);
  const moderation = useModeration();

  useEffect(() => {
    if (!tournamentId) return;
    return subscribeToTournament(tournamentId, setTournament, (e) => {
      console.warn("Failed to load tournament", e);
      setTournament(null);
    });
  }, [tournamentId]);

  const profiles = useUserProfiles(
    tournament
      ? [tournament.createdBy, ...tournament.participantIds, ...tournament.scorekeeperIds]
      : [],
  );

  if (tournament === undefined) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Tournament" />
        <ActivityIndicator style={styles.loader} />
      </View>
    );
  }
  if (tournament === null) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Tournament" />
        <View style={styles.notice}>
          <Ionicons name="trophy-outline" size={40} color={COLORS.textFaint} />
          <Text style={styles.noticeText}>
            This tournament was cancelled or no longer exists.
          </Text>
        </View>
      </View>
    );
  }

  const uid = user?.uid ?? "";
  const isOrganizer = tournament.createdBy === uid;
  const hasJoined = tournament.participantIds.includes(uid);
  const registering = tournament.status === "registering";
  const spotsLeft = tournament.maxParticipants - tournament.participantIds.length;
  const preformedIds = new Set(tournament.preformedTeams.flatMap((t) => t.playerIds));
  const soloIds = tournament.participantIds.filter((id) => !preformedIds.has(id));
  const projectedTeams = countTeams(
    soloIds.length,
    tournament.preformedTeams,
    tournament.teamSize,
  );
  const myTeam = tournament.teams.find((t) => t.playerIds.includes(uid));
  const champion = tournament.teams.find(
    (t) => t.id === getChampion(tournament.bracket),
  );
  const statusMeta = TOURNAMENT_STATUS_META[tournament.status];
  const nameOf = (id: string) =>
    id === uid ? "You" : (profiles.get(id)?.displayName ?? "Player");
  const organizerName = isOrganizer ? "you" : profiles.get(tournament.createdBy)?.displayName;
  const canKeepScore = isOrganizer || tournament.scorekeeperIds.includes(uid);
  const scoringOpen = canKeepScore && tournament.status === "in_progress";

  const run = async (kind: Exclude<Busy, null>, title: string, action: () => Promise<unknown>) => {
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      showError(title, e);
    } finally {
      setBusy(null);
    }
  };

  const handleLeave = () =>
    Alert.alert("Leave tournament?", "You can rejoin while registration is open.", [
      { text: "Stay", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () =>
          run("leave", "Couldn't leave tournament", () =>
            leaveTournament(tournament.id, uid),
          ),
      },
    ]);

  const handleStart = () =>
    Alert.alert(
      "Start the tournament?",
      `Registration closes and ${projectedTeams} teams will be formed. Solo players are assigned to teams at random.`,
      [
        { text: "Not yet", style: "cancel" },
        {
          text: "Start",
          onPress: () =>
            run("start", "Couldn't start tournament", () =>
              startTournament(tournament.id),
            ),
        },
      ],
    );

  const handleCancel = () =>
    Alert.alert("Cancel this tournament?", "It will be deleted for everyone.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel tournament",
        style: "destructive",
        onPress: () =>
          run("cancel", "Couldn't cancel tournament", async () => {
            await deleteTournament(tournament.id);
            router.back();
          }),
      },
    ]);

  const teamName = (id: string | null) =>
    tournament.teams.find((t) => t.id === id)?.name ?? "TBD";

  const submitScore = (scoreA: number, scoreB: number) =>
    scoringMatch
      ? reportMatchScore(
          tournament.id,
          scoringMatch.roundIndex,
          scoringMatch.matchIndex,
          scoreA,
          scoreB,
        )
      : Promise.resolve();

  const handleRemoveScorekeeper = (id: string) =>
    Alert.alert("Remove scorekeeper?", `${nameOf(id)} won't be able to enter scores.`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          removeScorekeeper(tournament.id, id).catch((e) =>
            showError("Couldn't remove scorekeeper", e),
          ),
      },
    ]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Tournament" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View style={styles.hero}>
          <Pill label={statusMeta.label} color={statusMeta.color} background={statusMeta.background} />
          <Text style={styles.title}>{tournament.title}</Text>
          <Text style={styles.subtitle}>
            {SPORT_LABELS[tournament.sport]} · {formatTeamFormat(tournament.teamSize)} ·
            up to {tournament.maxTeams} teams
          </Text>

          <InfoRow icon="calendar-outline">
            <Text style={styles.infoText}>
              {formatDayLabel(tournament.startTime, now)} at {formatTime(tournament.startTime)}
            </Text>
            <Text style={styles.infoSubtext}>{formatRelative(tournament.startTime, now)}</Text>
          </InfoRow>
          <InfoRow icon="location-outline">
            <Text style={styles.infoText}>{tournament.locationName}</Text>
            <SpotHours spot={{ ...tournament, name: tournament.locationName }} />
            <DirectionsButton spot={tournament} label={tournament.locationName} />
          </InfoRow>
          {organizerName ? (
            <InfoRow icon="person-outline">
              <Text style={styles.infoText}>Organized by {organizerName}</Text>
            </InfoRow>
          ) : null}
        </View>

        {champion && (
          <View style={styles.championBanner}>
            <Ionicons name="trophy" size={28} color={COLORS.gold} />
            <View style={styles.flex}>
              <Text style={styles.championLabel}>Champion</Text>
              <Text style={styles.championName}>{champion.name}</Text>
              <Text style={styles.championPlayers}>
                {champion.playerIds.map(nameOf).join(", ")}
              </Text>
            </View>
          </View>
        )}

        {registering && (
          <Section title="Registration">
            <Text style={styles.progressLabel}>
              {tournament.participantIds.length} of {tournament.maxParticipants} players ·{" "}
              {projectedTeams} team{projectedTeams === 1 ? "" : "s"} so far
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(
                      100,
                      (tournament.participantIds.length / tournament.maxParticipants) * 100,
                    )}%`,
                  },
                ]}
              />
            </View>

            {tournament.preformedTeams.map((team) => (
              <View key={team.id} style={styles.teamCard}>
                <Text style={styles.teamName}>
                  {team.name}{" "}
                  <Text style={styles.teamCount}>
                    ({team.playerIds.length}/{tournament.teamSize})
                  </Text>
                </Text>
                <Text style={styles.teamPlayers}>{team.playerIds.map(nameOf).join(", ")}</Text>
              </View>
            ))}
            {soloIds.length > 0 && (
              <View style={styles.teamCard}>
                <Text style={styles.teamName}>Solo players</Text>
                <Text style={styles.teamPlayers}>{soloIds.map(nameOf).join(", ")}</Text>
              </View>
            )}

            <View style={styles.actions}>
              {!hasJoined ? (
                spotsLeft > 0 ? (
                  <View style={styles.row}>
                    <Button
                      title="Join solo"
                      variant="secondary"
                      onPress={() =>
                        run("join", "Couldn't join", () => joinTournamentSolo(tournament.id, uid))
                      }
                      loading={busy === "join"}
                      style={styles.flex}
                    />
                    {tournament.teamSize > 1 && (
                      <Button
                        title="Register a team"
                        onPress={() => setTeamModalVisible(true)}
                        style={styles.flex}
                      />
                    )}
                  </View>
                ) : (
                  <Text style={styles.fullText}>This tournament is full.</Text>
                )
              ) : (
                <Button
                  title="Leave tournament"
                  variant="danger"
                  onPress={handleLeave}
                  loading={busy === "leave"}
                />
              )}
              {isOrganizer && (
                <>
                  <Button
                    title="Lock teams & start bracket"
                    variant="dark"
                    icon="play"
                    onPress={handleStart}
                    loading={busy === "start"}
                    disabled={projectedTeams < MIN_TEAMS}
                  />
                  {projectedTeams < MIN_TEAMS && (
                    <Text style={styles.hint}>
                      You need at least {MIN_TEAMS} teams to start.
                    </Text>
                  )}
                </>
              )}
            </View>
          </Section>
        )}

        {tournament.bracket.length > 0 && (
          <View style={styles.bracketSection}>
            <Text style={[styles.sectionTitle, styles.padded]}>Bracket</Text>
            {scoringOpen && (
              <Text style={[styles.hint, styles.padded]}>
                Tap a highlighted match to enter its final score. The winner advances.
              </Text>
            )}
            <BracketView
              bracket={tournament.bracket}
              teams={tournament.teams}
              myTeamId={myTeam?.id}
              onSelectMatch={scoringOpen ? setScoringMatch : undefined}
            />
          </View>
        )}

        {tournament.teams.length > 0 && (
          <Section title="Teams">
            {tournament.teams.map((team) => (
              <View
                key={team.id}
                style={[styles.teamCard, team.id === myTeam?.id && styles.myTeam]}
              >
                <Text style={styles.teamName}>
                  {team.name}
                  {team.id === myTeam?.id ? <Text style={styles.teamCount}>  · your team</Text> : null}
                </Text>
                <Text style={styles.teamPlayers}>{team.playerIds.map(nameOf).join(", ")}</Text>
              </View>
            ))}
          </Section>
        )}

        {(isOrganizer || tournament.scorekeeperIds.length > 0) && (
          <Section title="Scorekeepers">
            <Text style={styles.hint}>
              {isOrganizer
                ? "You can always enter scores. Add people to help keep score."
                : "These people can enter match scores."}
            </Text>
            {tournament.scorekeeperIds.length > 0 && (
              <View style={styles.chips}>
                {tournament.scorekeeperIds.map((id) => (
                  <Chip
                    key={id}
                    label={nameOf(id)}
                    selected
                    color={COLORS.primary}
                    removable={isOrganizer}
                    onPress={isOrganizer ? () => handleRemoveScorekeeper(id) : undefined}
                  />
                ))}
              </View>
            )}
            {isOrganizer && tournament.status !== "completed" && (
              <Button
                title="Add scorekeeper"
                icon="person-add-outline"
                variant="outline"
                size="sm"
                onPress={() => setScorekeeperSheetVisible(true)}
                style={styles.alignStart}
              />
            )}
          </Section>
        )}

        {!isOrganizer && (
          <Pressable
            onPress={() =>
              moderation.report({
                type: "tournament",
                tournamentId: tournament.id,
                userId: tournament.createdBy,
                title: tournament.title,
              })
            }
            hitSlop={8}
            style={styles.reportLink}
            accessibilityRole="button"
          >
            <Text style={styles.reportText}>Report this tournament</Text>
          </Pressable>
        )}

        {isOrganizer && (
          <Section title="Organizer">
            <Button
              title="Cancel tournament"
              variant="danger"
              onPress={handleCancel}
              loading={busy === "cancel"}
            />
          </Section>
        )}
      </ScrollView>

      {moderation.reportSheet}

      {scoringMatch && (
        <ReportScoreSheet
          key={scoringMatch.id}
          visible
          onClose={() => setScoringMatch(null)}
          teamAName={teamName(scoringMatch.teamAId)}
          teamBName={teamName(scoringMatch.teamBId)}
          onSubmit={submitScore}
        />
      )}

      {isOrganizer && (
        <AddScorekeeperSheet
          visible={scorekeeperSheetVisible}
          onClose={() => setScorekeeperSheetVisible(false)}
          tournament={tournament}
        />
      )}

      {hasJoined === false && registering && (
        <RegisterTeamModal
          visible={teamModalVisible}
          onClose={() => setTeamModalVisible(false)}
          tournament={tournament}
          currentUserId={uid}
        />
      )}
    </View>
  );
}

function InfoRow({
  icon,
  children,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  children: ReactNode;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={20} color={COLORS.textMuted} />
      <View style={styles.flex}>{children}</View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  loader: { marginTop: 40 },
  flex: { flex: 1 },
  row: { flexDirection: "row", gap: 10 },
  notice: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32 },
  noticeText: { fontSize: 15, color: COLORS.textMuted, textAlign: "center" },
  hero: { paddingHorizontal: 20, paddingTop: 4, gap: 4 },
  title: { fontSize: 24, fontWeight: "700", color: COLORS.text, marginTop: 6 },
  subtitle: { fontSize: 14, color: COLORS.textMuted, marginBottom: 8 },
  infoRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  infoText: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  infoSubtext: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  championBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    margin: 20,
    marginBottom: 0,
    padding: 16,
    borderRadius: 14,
    backgroundColor: COLORS.goldSoft,
  },
  championLabel: { fontSize: 12, fontWeight: "700", color: "#92400E", textTransform: "uppercase" },
  championName: { fontSize: 18, fontWeight: "800", color: "#78350F" },
  championPlayers: { fontSize: 13, color: "#92400E", marginTop: 2 },
  section: { paddingHorizontal: 20, marginTop: 24, gap: 10 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: COLORS.text },
  padded: { paddingHorizontal: 20 },
  bracketSection: { marginTop: 24, gap: 10 },
  progressLabel: { fontSize: 14, color: COLORS.textSecondary },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  progressFill: { height: 6, backgroundColor: COLORS.primary },
  teamCard: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.surface,
  },
  myTeam: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  teamName: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  teamCount: { fontWeight: "500", color: COLORS.textMuted },
  teamPlayers: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  actions: { gap: 10, marginTop: 4 },
  fullText: { fontSize: 14, color: COLORS.textMuted, textAlign: "center" },
  hint: { fontSize: 12, color: COLORS.textFaint },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  alignStart: { alignSelf: "flex-start" },
  reportLink: { alignSelf: "center", marginTop: 28, padding: 4 },
  reportText: { fontSize: 12, color: COLORS.textFaint, textDecorationLine: "underline" },
});
