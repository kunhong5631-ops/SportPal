import { StyleSheet, Text, View } from "react-native";
import { addScorekeeper } from "../../lib/tournaments";
import { Tournament } from "../../types/tournament";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import { showError } from "../../utils/errors";
import PlayerSearch from "../players/PlayerSearch";
import BottomSheet from "../ui/BottomSheet";

interface AddScorekeeperSheetProps {
  visible: boolean;
  onClose: () => void;
  tournament: Tournament;
}

export default function AddScorekeeperSheet({
  visible,
  onClose,
  tournament,
}: AddScorekeeperSheetProps) {
  const add = async (user: UserProfile) => {
    try {
      await addScorekeeper(tournament.id, user.uid);
      onClose();
    } catch (e) {
      showError("Couldn't add scorekeeper", e);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Add a scorekeeper">
      <View style={styles.body}>
        <Text style={styles.hint}>
          Scorekeepers can enter match scores. They can&apos;t change anything else.
        </Text>
        <PlayerSearch
          onSelect={add}
          // the organizer can already keep score
          hiddenIds={[tournament.createdBy]}
          unavailable={{ ids: tournament.scorekeeperIds, label: "Already a scorekeeper" }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: 8 },
  hint: { fontSize: 13, color: COLORS.textMuted },
});
