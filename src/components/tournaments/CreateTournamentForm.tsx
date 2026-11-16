import { type ReactNode, useRef, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { createTournament } from "../../lib/tournaments";
import { useAuth } from "../../store/AuthContext";
import { Sport } from "../../types/game";
import { SpotLocation } from "../../types/map";
import {
  COLORS,
  MAX_TEAMS_OPTIONS,
  SPORT_LABELS,
  teamSizeOptions,
} from "../../utils/constants";
import { showError } from "../../utils/errors";
import LocationPicker from "../games/LocationPicker";
import SportPicker from "../games/SportPicker";
import TimeSlotPicker from "../games/TimeSlotPicker";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import TextField from "../ui/TextField";
import { formatTeamFormat } from "./TournamentCard";

interface CreateTournamentFormProps {
  visible: boolean;
  onClose: () => void;
  /** Called once the sheet has fully closed, with the new tournament's id */
  onCreated: (tournamentId: string) => void;
  knownSpots: SpotLocation[];
}

// Tournaments have no set length; assume about 3 hours of play when checking
// that they finish by the 6 PM cutoff
const TOURNAMENT_PLAY_MINUTES = 180;

export default function CreateTournamentForm({
  visible,
  onClose,
  onCreated,
  knownSpots,
}: CreateTournamentFormProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [sport, setSport] = useState<Sport>("basketball");
  const [location, setLocation] = useState<SpotLocation | null>(null);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [teamSize, setTeamSize] = useState(2);
  const [maxTeams, setMaxTeams] = useState(8);
  const [organizerPlays, setOrganizerPlays] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const createdId = useRef<string | null>(null);

  const sizeOptions = teamSizeOptions(sport);
  const changeSport = (next: Sport) => {
    setSport(next);
    // e.g. 5v5 basketball → tennis, which is only singles or doubles
    const allowed = teamSizeOptions(next);
    if (!allowed.includes(teamSize)) setTeamSize(allowed[0]);
  };

  const defaultTitle = `${SPORT_LABELS[sport]} ${formatTeamFormat(teamSize)} Tournament`;
  const canSubmit = !!location && !!startTime && !!user;

  const handleSubmit = async () => {
    if (!location || !startTime || !user) return;
    if (new Date(startTime).getTime() < Date.now()) {
      setStartTime(null);
      showError("Pick a new time", new Error("That start time has already passed."));
      return;
    }
    setSubmitting(true);
    try {
      createdId.current = await createTournament(
        {
          title: title.trim() || defaultTitle,
          sport,
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          startTime,
          teamSize,
          maxTeams,
        },
        user.uid,
        organizerPlays,
      );
      onClose();
    } catch (e) {
      showError("Couldn't create tournament", e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismissed = () => {
    const id = createdId.current;
    if (!id) return;
    createdId.current = null;
    setTitle("");
    setLocation(null);
    setStartTime(null);
    onCreated(id);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onDismissed={handleDismissed}
      title="Organize a tournament"
      footer={
        <>
          <Button
            title="Create tournament"
            onPress={handleSubmit}
            loading={submitting}
            disabled={!canSubmit}
          />
          {!canSubmit && (
            <Text style={styles.footerHint}>
              {!location ? "Pick a spot to continue" : "Pick a time to continue"}
            </Text>
          )}
        </>
      }
    >
      <View style={styles.form}>
        <Section label="Sport">
          <SportPicker value={sport} onChange={changeSport} />
        </Section>

        <Section label="Where">
          <LocationPicker
            value={location}
            onChange={setLocation}
            knownSpots={knownSpots}
          />
        </Section>

        <Section label="When">
          <TimeSlotPicker
            value={startTime}
            onChange={setStartTime}
            durationMinutes={TOURNAMENT_PLAY_MINUTES}
          />
        </Section>

        <Section label="Team size">
          <View style={styles.wrap}>
            {sizeOptions.map((size) => (
              <Chip
                key={size}
                label={formatTeamFormat(size)}
                selected={teamSize === size}
                onPress={() => setTeamSize(size)}
              />
            ))}
          </View>
        </Section>

        <Section label="Max teams">
          <View style={styles.wrap}>
            {MAX_TEAMS_OPTIONS.map((n) => (
              <Chip
                key={n}
                label={`${n} teams`}
                selected={maxTeams === n}
                onPress={() => setMaxTeams(n)}
              />
            ))}
          </View>
          <Text style={styles.hint}>
            Up to {maxTeams * teamSize} players. Solo sign-ups are split into
            teams automatically when you start the bracket.
          </Text>
        </Section>

        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.switchLabel}>I&apos;m playing too</Text>
            <Text style={styles.hint}>Turn off if you&apos;re only organizing.</Text>
          </View>
          <Switch
            value={organizerPlays}
            onValueChange={setOrganizerPlays}
            trackColor={{ true: COLORS.primary }}
          />
        </View>

        <TextField
          label="Name (optional)"
          placeholder={defaultTitle}
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />
      </View>
    </BottomSheet>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 18, paddingBottom: 8 },
  section: { gap: 8 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hint: { fontSize: 12, color: COLORS.textFaint },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  switchLabel: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  footerHint: { textAlign: "center", fontSize: 12, color: COLORS.textFaint },
});
