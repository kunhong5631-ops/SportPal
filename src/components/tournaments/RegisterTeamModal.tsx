import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { registerTeam } from "../../lib/tournaments";
import { Tournament } from "../../types/tournament";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import { showError } from "../../utils/errors";
import PlayerSearch from "../players/PlayerSearch";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import TextField from "../ui/TextField";

interface RegisterTeamModalProps {
  visible: boolean;
  onClose: () => void;
  tournament: Tournament;
  currentUserId: string;
}

export default function RegisterTeamModal({
  visible,
  onClose,
  tournament,
  currentUserId,
}: RegisterTeamModalProps) {
  const [teamName, setTeamName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<UserProfile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const spotsLeft = tournament.maxParticipants - tournament.participantIds.length;
  // You're included automatically, and a team can't take more spots than remain
  const maxTeammates = Math.max(0, Math.min(tournament.teamSize, spotsLeft) - 1);

  const addMember = (u: UserProfile) => {
    if (selectedMembers.length >= maxTeammates) return;
    setSelectedMembers((prev) => [...prev, u]);
  };

  const removeMember = (uid: string) => {
    setSelectedMembers((prev) => prev.filter((m) => m.uid !== uid));
  };

  const handleSubmit = async () => {
    const name = teamName.trim();
    if (!name) return;
    setSubmitting(true);
    try {
      await registerTeam(tournament.id, name, [
        currentUserId,
        ...selectedMembers.map((m) => m.uid),
      ]);
      setTeamName("");
      setSelectedMembers([]);
      onClose();
    } catch (e) {
      showError("Couldn't register team", e);
    } finally {
      setSubmitting(false);
    }
  };

  const openSeats = tournament.teamSize - 1 - selectedMembers.length;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Register your team"
      footer={
        <Button
          title="Register team"
          onPress={handleSubmit}
          loading={submitting}
          disabled={!teamName.trim()}
        />
      }
    >
      <View style={styles.form}>
        <TextField
          label="Team name"
          placeholder="e.g. The Ballers"
          value={teamName}
          onChangeText={setTeamName}
          maxLength={30}
        />

        <View style={styles.section}>
          <Text style={styles.label}>
            Teammates ({selectedMembers.length + 1}/{tournament.teamSize})
          </Text>
          <View style={styles.selectedRow}>
            <Chip label="You" selected color={COLORS.primary} />
            {selectedMembers.map((m) => (
              <Chip
                key={m.uid}
                label={m.displayName}
                selected
                color={COLORS.primary}
                removable
                onPress={() => removeMember(m.uid)}
              />
            ))}
          </View>
          {openSeats > 0 && (
            <Text style={styles.hint}>
              Open seats are filled with solo players when the bracket starts.
            </Text>
          )}
        </View>

        {selectedMembers.length < maxTeammates && (
          <View style={styles.section}>
            <PlayerSearch
              onSelect={addMember}
              hiddenIds={[currentUserId, ...selectedMembers.map((m) => m.uid)]}
              unavailable={{
                ids: tournament.participantIds,
                label: "Already registered",
              }}
            />
          </View>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 18, paddingBottom: 8 },
  section: { gap: 8 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
  selectedRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hint: { fontSize: 12, color: COLORS.textFaint },
});
