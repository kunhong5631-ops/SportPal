import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../utils/constants";
import { showError } from "../../utils/errors";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import TextField from "../ui/TextField";

interface ReportScoreSheetProps {
  visible: boolean;
  onClose: () => void;
  teamAName: string;
  teamBName: string;
  /** Saves the final score; the sheet closes once it resolves */
  onSubmit: (scoreA: number, scoreB: number) => Promise<void>;
}

const parseScore = (text: string) => (/^\d{1,3}$/.test(text) ? Number(text) : null);

/** Final-score entry for one bracket match. Give it a `key` per match. */
export default function ReportScoreSheet({
  visible,
  onClose,
  teamAName,
  teamBName,
  onSubmit,
}: ReportScoreSheetProps) {
  const [scoreA, setScoreA] = useState("");
  const [scoreB, setScoreB] = useState("");
  const [saving, setSaving] = useState(false);

  const a = parseScore(scoreA);
  const b = parseScore(scoreB);
  const tie = a !== null && a === b;
  const winner = a === null || b === null || tie ? null : a > b ? teamAName : teamBName;

  const save = async () => {
    if (a === null || b === null || tie) return;
    setSaving(true);
    try {
      await onSubmit(a, b);
      onClose();
    } catch (e) {
      showError("Couldn't save score", e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Enter final score"
      footer={
        <Button
          title={winner ? `Save · ${winner} advances` : "Save score"}
          onPress={save}
          loading={saving}
          disabled={!winner}
        />
      }
    >
      <View style={styles.form}>
        <View style={styles.row}>
          <Text style={styles.team} numberOfLines={2}>
            {teamAName}
          </Text>
          <TextField
            value={scoreA}
            onChangeText={(t) => setScoreA(t.replace(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="0"
            style={styles.score}
            accessibilityLabel={`${teamAName} score`}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.team} numberOfLines={2}>
            {teamBName}
          </Text>
          <TextField
            value={scoreB}
            onChangeText={(t) => setScoreB(t.replace(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="0"
            style={styles.score}
            accessibilityLabel={`${teamBName} score`}
          />
        </View>
        {tie && (
          <Text style={styles.error}>
            A match can&apos;t end in a tie. Enter the final score with a winner.
          </Text>
        )}
        <Text style={styles.hint}>
          Results can&apos;t be changed after saving, so double-check the score.
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14, paddingBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  team: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.text },
  score: { width: 80, textAlign: "center", fontSize: 20, fontWeight: "700" },
  error: { fontSize: 13, color: COLORS.danger },
  hint: { fontSize: 12, color: COLORS.textFaint },
});
