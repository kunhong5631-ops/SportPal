import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { type ComponentProps, type ReactNode, useRef, useState } from "react";
import { Alert, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useGames } from "../../hooks/useGames";
import { useModeration } from "../../hooks/useModeration";
import { useNow } from "../../hooks/useNow";
import { useUserLocation } from "../../hooks/useUserLocation";
import { useUserProfiles } from "../../hooks/useUserProfiles";
import { cancelGame, joinGame, leaveGame } from "../../lib/games";
import { useAuth } from "../../store/AuthContext";
import { Game } from "../../types/game";
import {
  COLORS,
  SPORT_COLORS,
  SPORT_ICONS,
  SPORT_LABELS,
} from "../../utils/constants";
import { showError } from "../../utils/errors";
import {
  formatDayLabel,
  formatRelative,
  formatTimeRange,
  formatWhen,
} from "../../utils/formatDate";
import {
  GAME_STATUS_META,
  getGameStatus,
  spotsLeft,
} from "../../utils/gameStatus";
import { distanceKm, formatDistance, spotKey, toPoint } from "../../utils/geo";
import { gamesNearSpot, getSpotActivity } from "../../utils/spotActivity";
import PlayerRoster from "../players/PlayerRoster";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import Pill from "../ui/Pill";
import DirectionsButton from "./DirectionsButton";
import SpotActivityBadge from "./SpotActivityBadge";
import SpotHours from "./SpotHours";

interface GameDetailsSheetProps {
  visible: boolean;
  /** Pass the live game object so joins/leaves by others show up immediately */
  game: Game | null;
  onClose: () => void;
  onDismissed?: () => void;
}

type Busy = "join" | "leave" | "cancel" | null;

export default function GameDetailsSheet({
  visible,
  game,
  onClose,
  onDismissed,
}: GameDetailsSheetProps) {
  const { user } = useAuth();
  const now = useNow(30 * 1000);
  const userLocation = useUserLocation();
  const { items: allGames } = useGames();
  const moderation = useModeration();
  const profiles = useUserProfiles(game?.participantIds ?? []);
  const [busy, setBusy] = useState<Busy>(null);
  // Navigation waits until the sheet's modal is gone, or the modal would cover the new screen
  const afterDismiss = useRef<(() => void) | null>(null);

  const handleDismissed = () => {
    afterDismiss.current?.();
    afterDismiss.current = null;
    onDismissed?.();
  };

  const run = async (
    kind: Exclude<Busy, null>,
    action: () => Promise<void>,
  ) => {
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      showError(
        kind === "join"
          ? "Couldn't join game"
          : kind === "leave"
            ? "Couldn't leave game"
            : "Couldn't cancel game",
        e,
      );
    } finally {
      setBusy(null);
    }
  };

  if (!game) {
    return (
      <BottomSheet
        visible={false}
        onClose={onClose}
        onDismissed={handleDismissed}
      >
        {null}
      </BottomSheet>
    );
  }

  const uid = user?.uid ?? "";
  const isHost = game.createdBy === uid;
  const isJoined = game.participantIds.includes(uid);
  const status = getGameStatus(game, now);
  const statusMeta = GAME_STATUS_META[status];
  const left = spotsLeft(game);
  const hostName = isHost ? "you" : profiles.get(game.createdBy)?.displayName;
  const distance = userLocation
    ? formatDistance(distanceKm(toPoint(userLocation), game))
    : null;
  const spotActivity = getSpotActivity(
    gamesNearSpot(allGames, game),
    now,
    game.id,
  );

  const handleJoin = () => run("join", () => joinGame(game.id, uid));

  const handleLeave = () =>
    Alert.alert(
      "Leave this game?",
      "Your spot will open up for someone else.",
      [
        { text: "Stay", style: "cancel" },
        {
          text: "Leave",
          style: "destructive",
          onPress: () => run("leave", () => leaveGame(game.id, uid)),
        },
      ],
    );

  const handleCancel = () =>
    Alert.alert(
      "Cancel this game?",
      "It will be removed from the map and the group chat will be deleted.",
      [
        { text: "Keep game", style: "cancel" },
        {
          text: "Cancel game",
          style: "destructive",
          onPress: () =>
            run("cancel", async () => {
              await cancelGame(game.id);
              onClose();
            }),
        },
      ],
    );

  const handleOpenChat = () => {
    afterDismiss.current = () =>
      router.push({
        pathname: "/game-chat/[gameId]",
        params: { gameId: game.id },
      });
    onClose();
  };

  const handleShare = () => {
    const link = Linking.createURL("/", { queryParams: { gameId: game.id } });
    const spots = left > 0 ? `${left} spot${left > 1 ? "s" : ""} left` : "Full";
    Share.share({
      message: `${game.title} (${SPORT_LABELS[game.sport]}): ${formatWhen(
        game.startTime,
        now,
      )} at ${game.locationName}. ${spots}. Join on SportPals: ${link}`,
    }).catch(() => {});
  };

  const joinDisabled = status === "ended" || left === 0;
  const joinTitle =
    status === "ended" ? "Game ended" : left === 0 ? "Game full" : "Join game";

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onDismissed={handleDismissed}
      headerLeft={
        <View style={styles.badges}>
          <View
            style={[
              styles.sportBadge,
              { backgroundColor: SPORT_COLORS[game.sport] },
            ]}
          >
            <MaterialCommunityIcons
              name={SPORT_ICONS[game.sport]}
              size={13}
              color={COLORS.white}
            />
            <Text style={styles.sportBadgeText}>
              {SPORT_LABELS[game.sport]}
            </Text>
          </View>
          <Pill
            label={statusMeta.label}
            color={statusMeta.color}
            background={statusMeta.background}
          />
        </View>
      }
      footer={
        <>
          {isJoined ? (
            <Button
              title="Open group chat"
              icon="chatbubbles"
              onPress={handleOpenChat}
            />
          ) : (
            <Button
              title={joinTitle}
              onPress={handleJoin}
              loading={busy === "join"}
              disabled={joinDisabled}
            />
          )}
          <View style={styles.secondaryRow}>
            <Button
              title="Share"
              icon="share-outline"
              variant="secondary"
              size="sm"
              onPress={handleShare}
              style={styles.flex}
            />
            {isHost ? (
              <Button
                title="Cancel game"
                variant="danger"
                size="sm"
                onPress={handleCancel}
                loading={busy === "cancel"}
                style={styles.flex}
              />
            ) : isJoined ? (
              <Button
                title="Leave"
                variant="danger"
                size="sm"
                onPress={handleLeave}
                loading={busy === "leave"}
                style={styles.flex}
              />
            ) : null}
          </View>
        </>
      }
    >
      <Text style={styles.title}>{game.title}</Text>
      {hostName ? (
        <Text style={styles.hostedBy}>Hosted by {hostName}</Text>
      ) : null}

      <InfoRow icon="calendar-outline">
        <Text style={styles.infoText}>
          {formatDayLabel(game.startTime, now)} ·{" "}
          {formatTimeRange(game.startTime, game.durationMinutes)}
        </Text>
        <Text style={styles.infoSubtext}>
          {status === "live"
            ? "Happening now"
            : formatRelative(game.startTime, now)}
        </Text>
      </InfoRow>

      <InfoRow icon="location-outline">
        <Text style={styles.infoText}>{game.locationName}</Text>
        {distance ? (
          <Text style={styles.infoSubtext}>{distance} away</Text>
        ) : null}
        <View style={styles.activity}>
          <SpotActivityBadge activity={spotActivity} />
        </View>
        <SpotHours
          key={spotKey(game)}
          spot={{ ...game, name: game.locationName }}
        />
        <DirectionsButton spot={game} label={game.locationName} />
      </InfoRow>

      <InfoRow icon="people-outline">
        <Text style={styles.infoText}>
          {game.participantIds.length} of {game.playersNeeded} players
        </Text>
        <Text
          style={[styles.infoSubtext, left === 0 && { color: COLORS.danger }]}
        >
          {left > 0
            ? `${left} spot${left > 1 ? "s" : ""} left`
            : "No spots left"}
        </Text>
      </InfoRow>

      {game.description ? (
        <InfoRow icon="document-text-outline">
          <Text style={styles.noteLabel}>Note</Text>
          <Text style={styles.description}>{game.description}</Text>
        </InfoRow>
      ) : null}

      {game.tags.length > 0 && (
        <View style={styles.tagsRow}>
          {game.tags.map((tag) => (
            <View key={tag} style={styles.tagPill}>
              <Text style={styles.tagPillText}>{tag}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.sectionLabel}>Who&apos;s playing</Text>
      <PlayerRoster
        playerIds={game.participantIds}
        profiles={profiles}
        hostId={game.createdBy}
        currentUid={uid}
        openSlots={left}
        onPressPlayer={moderation.showUserActions}
      />

      {!isHost && (
        <Pressable
          onPress={() =>
            moderation.report({
              type: "game",
              gameId: game.id,
              userId: game.createdBy,
              title: game.title,
            })
          }
          hitSlop={8}
          style={styles.reportLink}
          accessibilityRole="button"
        >
          <Text style={styles.reportText}>Report this game</Text>
        </Pressable>
      )}
      {/* Rendered inside the sheet so it opens on top of it */}
      {moderation.reportSheet}
    </BottomSheet>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  badges: { flexDirection: "row", alignItems: "center", gap: 8 },
  sportBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sportBadgeText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.text },
  hostedBy: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  infoText: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  infoSubtext: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  activity: { marginTop: 6 },
  noteLabel: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
  description: {
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.text,
    marginTop: 2,
  },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  tagPill: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagPillText: { fontSize: 11, fontWeight: "600", color: COLORS.textSecondary },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textMuted,
    marginTop: 16,
    marginBottom: 8,
  },
  secondaryRow: { flexDirection: "row", gap: 10 },
  reportLink: { alignSelf: "center", marginTop: 20, padding: 4 },
  reportText: { fontSize: 12, color: COLORS.textFaint, textDecorationLine: "underline" },
});
