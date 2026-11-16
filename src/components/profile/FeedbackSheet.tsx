import { useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import {
  FEEDBACK_CATEGORIES,
  FeedbackCategory,
  MAX_FEEDBACK_LENGTH,
  sendFeedback,
} from "../../lib/feedback";
import { useAuth } from "../../store/AuthContext";
import { COLORS } from "../../utils/constants";
import { showError } from "../../utils/errors";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import TextField from "../ui/TextField";

interface FeedbackSheetProps {
  visible: boolean;
  onClose: () => void;
}

const PLACEHOLDERS: Record<FeedbackCategory, string> = {
  Bug: "What happened, and what did you expect?",
  Idea: "What would make SportPals better for you?",
  Other: "What's on your mind?",
};

export default function FeedbackSheet({ visible, onClose }: FeedbackSheetProps) {
  const { user, profile } = useAuth();
  const [category, setCategory] = useState<FeedbackCategory>("Idea");
  const [message, setMessage] = useState("");
  const [allowReply, setAllowReply] = useState(true);
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!user || !message.trim()) return;
    setSending(true);
    try {
      await sendFeedback({
        uid: user.uid,
        displayName: profile?.displayName ?? "Unknown",
        replyEmail: allowReply ? (user.email ?? null) : null,
        category,
        message,
      });
      setMessage("");
      onClose();
      Alert.alert("Thanks for the feedback!", allowReply ? "We'll reply by email if needed." : undefined);
    } catch (e) {
      showError("Couldn't send feedback", e);
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Send feedback"
      footer={
        <Button title="Send" onPress={send} loading={sending} disabled={!message.trim()} />
      }
    >
      <View style={styles.body}>
        <View style={styles.categories}>
          {FEEDBACK_CATEGORIES.map((c) => (
            <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
        <TextField
          placeholder={PLACEHOLDERS[category]}
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={MAX_FEEDBACK_LENGTH}
          style={styles.message}
          hint={`${message.length}/${MAX_FEEDBACK_LENGTH}`}
        />
        <View style={styles.replyRow}>
          <View style={styles.flex}>
            <Text style={styles.replyLabel}>Let us reply by email</Text>
            <Text style={styles.replyHint} numberOfLines={1}>
              {allowReply ? `We'll see ${user?.email ?? "your email"}` : "Your email won't be shared"}
            </Text>
          </View>
          <Switch
            value={allowReply}
            onValueChange={setAllowReply}
            trackColor={{ true: COLORS.primary }}
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 14, paddingBottom: 8 },
  categories: { flexDirection: "row", gap: 8 },
  message: { minHeight: 120, textAlignVertical: "top" },
  replyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  replyLabel: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  replyHint: { fontSize: 12, color: COLORS.textFaint, marginTop: 2 },
});
