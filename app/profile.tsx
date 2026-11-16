import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { type ReactNode, useEffect, useState } from "react";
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
import GameCard from "../src/components/games/GameCard";
import GameDetailsSheet from "../src/components/games/GameDetailsSheet";
import FeedbackSheet from "../src/components/profile/FeedbackSheet";
import TournamentCard from "../src/components/tournaments/TournamentCard";
import Avatar from "../src/components/ui/Avatar";
import Button from "../src/components/ui/Button";
import Chip from "../src/components/ui/Chip";
import ScreenHeader from "../src/components/ui/ScreenHeader";
import { useNow } from "../src/hooks/useNow";
import { useUserProfiles } from "../src/hooks/useUserProfiles";
import { auth } from "../src/lib/firebase";
import { subscribeToUserGames } from "../src/lib/games";
import { subscribeToUserTournaments } from "../src/lib/tournaments";
import { useAuth } from "../src/store/AuthContext";
import { Game } from "../src/types/game";
import { Tournament } from "../src/types/tournament";
import {
  COLORS,
  PRIVACY_URL,
  TERMS_URL,
  SPORT_COLORS,
  SPORT_ICONS,
  SPORT_LABELS,
} from "../src/utils/constants";
import { showError } from "../src/utils/errors";
import { isGameOver } from "../src/utils/gameStatus";

const RECENT_GAMES_SHOWN = 5;

export default function ProfileScreen() {
  const { user, profile, signOut, deleteAccount, blockedUserIds, unblockUser } = useAuth();
  const blockedProfiles = useUserProfiles(blockedUserIds);
  const insets = useSafeAreaInsets();
  const now = useNow();
  const [games, setGames] = useState<Game[] | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    return subscribeToUserGames(user.uid, setGames, (e) => {
      // Signing out (or deleting the account) cuts listeners off; that's expected
      if (auth.currentUser) console.warn("Failed to load your games", e);
      setGames([]);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    return subscribeToUserTournaments(user.uid, setTournaments, (e) => {
      if (auth.currentUser) console.warn("Failed to load your tournaments", e);
    });
  }, [user]);

  const allGames = games ?? [];
  const upcoming = allGames
    .filter((g) => !isGameOver(g, now))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = allGames
    .filter((g) => isGameOver(g, now))
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
  const hostedCount = allGames.filter((g) => g.createdBy === user?.uid).length;
  const activeTournaments = tournaments.filter((t) => t.status !== "completed");
  const selectedGame = allGames.find((g) => g.id === selectedGameId) ?? null;

  const openGame = (game: Game) => {
    setSelectedGameId(game.id);
    setDetailsOpen(true);
  };

  const openTournament = (t: Tournament) =>
    router.push({
      pathname: "/tournament/[tournamentId]",
      params: { tournamentId: t.id },
    });

  const confirmSignOut = () =>
    Alert.alert("Sign out?", undefined, [
      { text: "Cancel", style: "cancel" },
      // The route guard sends us to the login screen
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      // Signs out on success; the route guard then shows the login screen
      await deleteAccount();
    } catch (e) {
      setDeleting(false);
      showError("Couldn't delete account", e);
    }
  };

  const confirmDeleteAccount = () =>
    Alert.alert(
      "Delete your account?",
      "This permanently deletes your profile, photo and chat messages, " +
        "plus any games and tournaments you host. You'll be removed from " +
        "games you've joined. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete account", style: "destructive", onPress: handleDeleteAccount },
      ],
    );

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Profile"
        right={
          profile ? (
            <Pressable onPress={() => router.push("/edit-profile")} hitSlop={10}>
              <Text style={styles.headerAction}>Edit</Text>
            </Pressable>
          ) : null
        }
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        {profile ? (
          <View style={styles.hero}>
            <Pressable
              onPress={() => router.push("/edit-avatar")}
              accessibilityRole="button"
              accessibilityLabel="Change profile picture"
            >
              <Avatar profile={profile} size={88} />
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color={COLORS.white} />
              </View>
            </Pressable>
            <Text style={styles.name}>{profile.displayName}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            {profile.favoriteSports?.length > 0 && (
              <View style={styles.sportsRow}>
                {profile.favoriteSports.map((s) => (
                  <Chip
                    key={s}
                    label={SPORT_LABELS[s]}
                    icon={SPORT_ICONS[s]}
                    color={SPORT_COLORS[s]}
                    selected
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.hero}>
            <Text style={styles.email}>
              We couldn&apos;t load your profile. Check your connection.
            </Text>
          </View>
        )}

        <View style={styles.stats}>
          <Stat value={upcoming.length} label="Upcoming" />
          <Stat value={past.length} label="Played" />
          <Stat value={hostedCount} label="Hosted" />
        </View>

        <Section title="Upcoming games">
          {games === null ? (
            <ActivityIndicator style={styles.loader} />
          ) : upcoming.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No upcoming games.</Text>
              <Button
                title="Find a game"
                variant="outline"
                size="sm"
                icon="map-outline"
                onPress={() => router.back()}
              />
            </View>
          ) : (
            upcoming.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                now={now}
                currentUid={user?.uid}
                onPress={() => openGame(game)}
              />
            ))
          )}
        </Section>

        {activeTournaments.length > 0 && (
          <Section title="Tournaments">
            {activeTournaments.map((t) => (
              <TournamentCard
                key={t.id}
                tournament={t}
                now={now}
                onPress={() => openTournament(t)}
              />
            ))}
          </Section>
        )}

        {past.length > 0 && (
          <Section title="Recent games">
            {past.slice(0, RECENT_GAMES_SHOWN).map((game) => (
              <GameCard
                key={game.id}
                game={game}
                now={now}
                currentUid={user?.uid}
                onPress={() => openGame(game)}
              />
            ))}
          </Section>
        )}

        {blockedUserIds.length > 0 && (
          <Section title="Blocked players">
            <Text style={styles.blockedHint}>
              You don&apos;t see their games, tournaments or messages. Tap to unblock.
            </Text>
            <View style={styles.blockedRow}>
              {blockedUserIds.map((id) => {
                const name = blockedProfiles.get(id)?.displayName ?? "Player";
                return (
                  <Chip
                    key={id}
                    label={name}
                    removable
                    onPress={() =>
                      Alert.alert(`Unblock ${name}?`, "You'll see their games and messages again.", [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Unblock",
                          onPress: () =>
                            unblockUser(id).catch((e) => showError("Couldn't unblock", e)),
                        },
                      ])
                    }
                  />
                );
              })}
            </View>
          </Section>
        )}

        <Button
          title="Sign out"
          variant="danger"
          icon="log-out-outline"
          onPress={confirmSignOut}
          style={styles.signOut}
        />
        <View style={styles.legalRow}>
          <Pressable onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} hitSlop={8}>
            <Text style={styles.legalLink}>Terms of Use</Text>
          </Pressable>
          <Text style={styles.legalDot}>·</Text>
          <Pressable onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} hitSlop={8}>
            <Text style={styles.legalLink}>Privacy Policy</Text>
          </Pressable>
          <Text style={styles.legalDot}>·</Text>
          <Pressable onPress={() => setFeedbackOpen(true)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.legalLink}>Send feedback</Text>
          </Pressable>
        </View>
        <Pressable
          onPress={confirmDeleteAccount}
          disabled={deleting}
          style={styles.deleteAccount}
          hitSlop={8}
          accessibilityRole="button"
        >
          {deleting ? (
            <ActivityIndicator color={COLORS.danger} />
          ) : (
            <Text style={styles.deleteAccountText}>Delete account</Text>
          )}
        </Pressable>
      </ScrollView>

      <FeedbackSheet visible={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <GameDetailsSheet
        visible={detailsOpen && !!selectedGame}
        game={selectedGame}
        onClose={() => setDetailsOpen(false)}
      />
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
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
  headerAction: { fontSize: 15, fontWeight: "600", color: COLORS.primary },
  content: { paddingHorizontal: 20 },
  hero: { alignItems: "center", paddingVertical: 12 },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 22, fontWeight: "700", color: COLORS.text, marginTop: 12 },
  email: { fontSize: 14, color: COLORS.textMuted, marginTop: 2, textAlign: "center" },
  bio: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 20,
  },
  sportsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },
  stats: {
    flexDirection: "row",
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceAlt,
  },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 20, fontWeight: "700", color: COLORS.text },
  statLabel: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  section: { marginTop: 24 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: COLORS.text, marginBottom: 4 },
  loader: { marginVertical: 16 },
  empty: { alignItems: "flex-start", gap: 10, paddingVertical: 8 },
  emptyText: { fontSize: 14, color: COLORS.textFaint },
  signOut: { marginTop: 32 },
  blockedHint: { fontSize: 13, color: COLORS.textMuted, marginBottom: 10 },
  blockedRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  deleteAccount: { alignSelf: "center", marginTop: 8, padding: 8 },
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
  },
  legalLink: { fontSize: 13, color: COLORS.textMuted },
  legalDot: { fontSize: 13, color: COLORS.textFaint },
  deleteAccountText: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
});
