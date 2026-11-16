import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "../../src/components/ui/Avatar";
import ScreenHeader from "../../src/components/ui/ScreenHeader";
import { MAX_MESSAGE_LENGTH, sendGameMessage, subscribeToGameChat } from "../../src/lib/chat";
import { subscribeToGame } from "../../src/lib/games";
import { useModeration } from "../../src/hooks/useModeration";
import { useAuth } from "../../src/store/AuthContext";
import { ChatMessage } from "../../src/types/chat";
import { Game } from "../../src/types/game";
import { COLORS } from "../../src/utils/constants";
import { showError } from "../../src/utils/errors";
import { formatMessageTime, formatWhen } from "../../src/utils/formatDate";

// Show a timestamp when the conversation pauses for this long
const TIME_GAP_MS = 15 * 60 * 1000;

export default function GameChatScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const { user, profile, blockedUserIds } = useAuth();
  const moderation = useModeration();
  const insets = useSafeAreaInsets();
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]); // newest first
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const isParticipant = !!game && !!user && game.participantIds.includes(user.uid);

  useEffect(() => {
    if (!gameId) return;
    return subscribeToGame(gameId, setGame, (e) => {
      console.warn("Failed to load game", e);
      setGame(null);
    });
  }, [gameId]);

  useEffect(() => {
    if (!gameId || !isParticipant) return;
    return subscribeToGameChat(gameId, setMessages, (e) =>
      console.warn("Chat subscription failed", e),
    );
  }, [gameId, isParticipant]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || !profile || !gameId) return;
    setInput("");
    setSending(true);
    try {
      await sendGameMessage(gameId, profile, text);
    } catch (e) {
      setInput(text); // give the message back so it isn't lost
      showError("Message not sent", e);
    } finally {
      setSending(false);
    }
  };

  // Messages from people you've blocked are hidden
  const visibleMessages = messages.filter((m) => !blockedUserIds.includes(m.senderId));

  const showMessageActions = (message: ChatMessage) =>
    Alert.alert(message.senderName, undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Report message",
        onPress: () =>
          gameId &&
          moderation.report({
            type: "message",
            gameId,
            messageId: message.id,
            userId: message.senderId,
            text: message.text,
          }),
      },
      {
        text: "Block",
        style: "destructive",
        onPress: () => moderation.confirmBlock(message.senderId, message.senderName),
      },
    ]);

  const renderMessage = ({ item, index }: { item: ChatMessage; index: number }) => {
    const older = visibleMessages[index + 1];
    const newer = visibleMessages[index - 1];
    const isMe = item.senderId === user?.uid;
    const showTime =
      !older ||
      new Date(item.createdAt).getTime() - new Date(older.createdAt).getTime() >
        TIME_GAP_MS;
    const firstInGroup = showTime || older?.senderId !== item.senderId;
    const lastInGroup = !newer || newer.senderId !== item.senderId;

    return (
      <View>
        {showTime && (
          <Text style={styles.timestamp}>{formatMessageTime(item.createdAt)}</Text>
        )}
        <View
          style={[
            styles.messageRow,
            isMe && styles.messageRowMe,
            !lastInGroup && styles.messageRowGrouped,
          ]}
        >
          {!isMe && (
            <View style={styles.avatarSlot}>
              {lastInGroup && (
                <Avatar
                  profile={{
                    displayName: item.senderName,
                    avatarType: item.senderAvatarType ?? "initials",
                    photoURL: item.senderPhotoURL,
                    presetId: item.senderPresetId,
                    avatarColor: item.senderAvatarColor,
                  }}
                  size={28}
                />
              )}
            </View>
          )}
          <Pressable
            onLongPress={isMe ? undefined : () => showMessageActions(item)}
            delayLongPress={350}
            style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}
            accessibilityHint={isMe ? undefined : "Long press to report or block"}
          >
            {!isMe && firstInGroup && (
              <Text style={styles.senderName}>{item.senderName}</Text>
            )}
            <Text style={[styles.messageText, isMe && styles.messageTextMe]}>
              {item.text}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  let body;
  if (game === undefined) {
    body = <ActivityIndicator style={styles.centered} />;
  } else if (game === null) {
    body = <Notice icon="close-circle-outline" text="This game was cancelled." />;
  } else if (!isParticipant) {
    body = <Notice icon="lock-closed-outline" text="Join this game to see the group chat." />;
  } else {
    body = (
      <>
        {visibleMessages.length === 0 ? (
          // Kept outside the inverted list, which would render it upside down
          <View style={styles.centered}>
            <Text style={styles.emptyText}>
              No messages yet. Say hi and sort out the details!
            </Text>
          </View>
        ) : (
          <FlatList
            inverted
            data={visibleMessages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
        )}
        <View style={[styles.inputRow, { paddingBottom: insets.bottom + 10 }]}>
          <TextInput
            style={styles.input}
            placeholder="Message the group…"
            placeholderTextColor={COLORS.textFaint}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={MAX_MESSAGE_LENGTH}
          />
          <Pressable
            style={[
              styles.sendButton,
              (!input.trim() || sending) && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!input.trim() || sending}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Ionicons name="send" size={18} color={COLORS.white} />
          </Pressable>
        </View>
      </>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.container}>
      <ScreenHeader
        title={game?.title ?? "Game chat"}
        subtitle={
          game
            ? `${formatWhen(game.startTime)} · ${game.participantIds.length} players`
            : undefined
        }
        bordered
      />
      {body}
      {moderation.reportSheet}
    </KeyboardAvoidingView>
  );
}

function Notice({
  icon,
  text,
}: {
  icon: "close-circle-outline" | "lock-closed-outline";
  text: string;
}) {
  return (
    <View style={styles.notice}>
      <Ionicons name={icon} size={36} color={COLORS.textFaint} />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  centered: { flex: 1, justifyContent: "center", paddingHorizontal: 32 },
  notice: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 32 },
  noticeText: { fontSize: 15, color: COLORS.textMuted, textAlign: "center" },
  messageList: { padding: 16 },
  emptyText: {
    textAlign: "center",
    color: COLORS.textFaint,
    fontSize: 14,
  },
  timestamp: {
    alignSelf: "center",
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textFaint,
    marginTop: 12,
    marginBottom: 6,
  },
  messageRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    maxWidth: "82%",
    marginBottom: 8,
  },
  messageRowGrouped: { marginBottom: 2 },
  messageRowMe: { alignSelf: "flex-end", flexDirection: "row-reverse" },
  avatarSlot: { width: 28 },
  bubble: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 1 },
  bubbleOther: { backgroundColor: COLORS.surface },
  bubbleMe: { backgroundColor: COLORS.primary },
  senderName: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  messageText: { fontSize: 15, color: COLORS.text, lineHeight: 20 },
  messageTextMe: { color: COLORS.white },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 120,
    color: COLORS.text,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: { backgroundColor: "#D1D5DB" },
});
