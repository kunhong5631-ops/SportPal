import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  REPORT_REASONS,
  ReportReason,
  ReportTarget,
  submitReport,
} from "../../lib/moderation";
import { useAuth } from "../../store/AuthContext";
import { COLORS } from "../../utils/constants";
import { showError } from "../../utils/errors";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import TextField from "../ui/TextField";

interface ReportSheetProps {
  target: ReportTarget;
  onClose: () => void;
  /** Called after the report is saved */
  onReported: () => void;
}

const TITLES: Record<ReportTarget["type"], string> = {
  message: "Report message",
  user: "Report player",
  game: "Report game",
  tournament: "Report tournament",
};

/** Mount only while reporting (give it a key per target). */
export default function ReportSheet({ target, onClose, onReported }: ReportSheetProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!reason || !user) return;
    setSending(true);
    try {
      await submitReport(user.uid, target, reason, details);
      onReported();
    } catch (e) {
      showError("Couldn't send report", e);
      setSending(false);
    }
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={TITLES[target.type]}
      footer={
        <Button title="Send report" onPress={send} loading={sending} disabled={!reason} />
      }
    >
      <View style={styles.body}>
        {target.type === "message" && (
          <Text style={styles.quote} numberOfLines={3}>
            “{target.text}”
          </Text>
        )}
        <Text style={styles.label}>What&apos;s wrong?</Text>
        <View style={styles.reasons}>
          {REPORT_REASONS.map((r) => (
            <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </View>
        <TextField
          label="Details (optional)"
          placeholder="Anything that helps us understand"
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={500}
          style={styles.details}
        />
        <Text style={styles.hint}>
          Reports are private. We review them within 24 hours and remove content or
          accounts that break the rules.
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: 8 },
  quote: {
    fontSize: 14,
    fontStyle: "italic",
    color: COLORS.textSecondary,
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: 10,
  },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
  reasons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  details: { minHeight: 80, textAlignVertical: "top" },
  hint: { fontSize: 12, color: COLORS.textFaint },
});
