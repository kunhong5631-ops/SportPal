import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useDebounce } from "../../hooks/useDebounce";
import { searchUsersByName } from "../../lib/users";
import { registerTeam } from "../../lib/tournaments";
import { Tournament } from "../../types/tournament";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import { showError } from "../../utils/errors";
import Avatar from "../ui/Avatar";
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
  const [searchText, setSearchText] = useState("");
  const debouncedSearch = useDebounce(searchText.trim(), 300);
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<UserProfile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const spotsLeft = tournament.maxParticipants - tournament.participantIds.length;
  // You're included automatically, and a team can't take more spots than remain
  const maxTeammates = Math.max(0, Math.min(tournament.teamSize, spotsLeft) - 1);

  useEffect(() => {
    if (!debouncedSearch) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    searchUsersByName(debouncedSearch)
      .then((users) => {
        if (!cancelled) setSearchResults(users);
      })
      .catch((e) => console.warn("Teammate search failed", e))
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch]);

  const visibleResults = searchResults.filter(
    (u) =>
      u.uid !== currentUserId &&
      !selectedMembers.some((m) => m.uid === u.uid),
  );

  const addMember = (u: UserProfile) => {
    if (selectedMembers.length >= maxTeammates) return;
    setSelectedMembers((prev) => [...prev, u]);
    setSearchText("");
    setSearchResults([]);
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
            <TextField
              placeholder="Search players by name"
              value={searchText}
              onChangeText={setSearchText}
              autoCorrect={false}
              autoCapitalize="none"
            />
            {searching && <ActivityIndicator style={styles.spinner} />}
            {visibleResults.map((u) => {
              const taken = tournament.participantIds.includes(u.uid);
              return (
                <Pressable
                  key={u.uid}
                  style={[styles.resultRow, taken && styles.resultTaken]}
                  onPress={() => addMember(u)}
                  disabled={taken}
                >
                  <Avatar profile={u} size={32} />
                  <Text style={styles.resultText}>{u.displayName}</Text>
                  {taken && <Text style={styles.takenText}>Already registered</Text>}
                </Pressable>
              );
            })}
            {!searching && debouncedSearch && visibleResults.length === 0 && (
              <Text style={styles.hint}>No players found.</Text>
            )}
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
  spinner: { marginVertical: 8 },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  resultTaken: { opacity: 0.5 },
  resultText: { flex: 1, fontSize: 14, color: COLORS.text },
  takenText: { fontSize: 11, color: COLORS.textMuted },
});
