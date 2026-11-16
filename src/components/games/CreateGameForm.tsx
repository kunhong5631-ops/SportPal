import { Ionicons } from "@expo/vector-icons";
import { type ReactNode, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { createGame } from "../../lib/games";
import { useAuth } from "../../store/AuthContext";
import { Game, Sport } from "../../types/game";
import { SpotLocation } from "../../types/map";
import {
  COLORS,
  COMMON_TAGS,
  DEFAULT_GAME_DURATION,
  GAME_DURATIONS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SPORT_DEFAULT_PLAYERS,
  SPORT_LABELS,
} from "../../utils/constants";
import { showError } from "../../utils/errors";
import { formatDuration } from "../../utils/formatDate";
import { gameEndMs, gameStartMs } from "../../utils/gameStatus";
import { gamesNearSpot } from "../../utils/spotActivity";
import BottomSheet from "../ui/BottomSheet";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import TextField from "../ui/TextField";
import LocationPicker from "./LocationPicker";
import SportPicker from "./SportPicker";
import TimeSlotPicker, { endsByCutoff } from "./TimeSlotPicker";

interface CreateGameFormProps {
  visible: boolean;
  onClose: () => void;
  /** Called once the sheet has fully closed, with the new game */
  onCreated: (game: Game) => void;
  existingGames: Game[];
  knownSpots: SpotLocation[];
}

const MAX_DESCRIPTION = 300;

export default function CreateGameForm({
  visible,
  onClose,
  onCreated,
  existingGames,
  knownSpots,
}: CreateGameFormProps) {
  const { user } = useAuth();
  const [sport, setSport] = useState<Sport>("basketball");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState<SpotLocation | null>(null);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [duration, setDuration] = useState(DEFAULT_GAME_DURATION);
  const [playersNeeded, setPlayersNeeded] = useState(SPORT_DEFAULT_PLAYERS.basketball);
  const [playersTouched, setPlayersTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const createdGame = useRef<Game | null>(null);

  const reset = () => {
    setSport("basketball");
    setTitle("");
    setLocation(null);
    setStartTime(null);
    setDuration(DEFAULT_GAME_DURATION);
    setPlayersNeeded(SPORT_DEFAULT_PLAYERS.basketball);
    setPlayersTouched(false);
    setDescription("");
    setSelectedTags([]);
    setTagInput("");
  };

  const changeSport = (s: Sport) => {
    setSport(s);
    if (!playersTouched) setPlayersNeeded(SPORT_DEFAULT_PLAYERS[s]);
  };

  const changeDuration = (minutes: number) => {
    setDuration(minutes);
    // A longer game may no longer finish by the 6 PM cutoff
    if (startTime && !endsByCutoff(startTime, minutes)) setStartTime(null);
  };

  const changePlayers = (delta: number) => {
    setPlayersTouched(true);
    setPlayersNeeded((n) => Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n + delta)));
  };

  const toggleTag = (tag: string) =>
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );

  const addCustomTag = () => {
    const trimmed = tagInput.trim();
    if (trimmed && !selectedTags.includes(trimmed)) {
      setSelectedTags((prev) => [...prev, trimmed]);
    }
    setTagInput("");
  };

  // Other games at this spot, so the time picker can flag clashes
  // Only the same sport competes for the same courts: a basketball game
  // doesn't make the pickleball courts busy
  const busyRanges = location
    ? gamesNearSpot(existingGames, location)
        .filter((g) => g.sport === sport)
        .map((g) => ({ start: gameStartMs(g), end: gameEndMs(g) }))
    : [];
  const sportName = SPORT_LABELS[sport].toLowerCase();

  const defaultTitle = `Pickup ${SPORT_LABELS[sport]}`;
  const customTags = selectedTags.filter(
    (t) => !(COMMON_TAGS as readonly string[]).includes(t),
  );
  const canSubmit = !!location && !!startTime && !!user;

  const handleSubmit = async () => {
    if (!location || !startTime || !user) return;
    // The draft survives closing the sheet, so the chosen slot may have passed
    if (new Date(startTime).getTime() < Date.now()) {
      setStartTime(null);
      showError("Pick a new time", new Error("That start time has already passed."));
      return;
    }
    setSubmitting(true);
    try {
      createdGame.current = await createGame(
        {
          title: title.trim() || defaultTitle,
          sport,
          description: description.trim() || undefined,
          latitude: location.latitude,
          longitude: location.longitude,
          locationName: location.name,
          playersNeeded,
          startTime,
          durationMinutes: duration,
          tags: selectedTags,
        },
        user.uid,
      );
      onClose();
    } catch (e) {
      showError("Couldn't create game", e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismissed = () => {
    const game = createdGame.current;
    if (!game) return; // closed without creating: keep the draft
    createdGame.current = null;
    reset();
    onCreated(game);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onDismissed={handleDismissed}
      title="Host a game"
      footer={
        <>
          <Button
            title="Create game"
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

        {/* Before "When": the busy labels depend on how long the game runs */}
        <Section label="How long">
          <View style={styles.wrap}>
            {GAME_DURATIONS.map((d) => (
              <Chip
                key={d}
                label={formatDuration(d)}
                selected={duration === d}
                onPress={() => changeDuration(d)}
              />
            ))}
          </View>
        </Section>

        <Section label="When">
          <TimeSlotPicker
            value={startTime}
            onChange={setStartTime}
            busyRanges={busyRanges}
            durationMinutes={duration}
            busyHint={`"Busy" means another ${sportName} game here overlaps that time.`}
          />
          {!location && (
            <Text style={styles.hint}>
              Pick a spot to see which times are already taken.
            </Text>
          )}
        </Section>

        <Section label="Players needed (including you)">
          <View style={styles.stepper}>
            <StepperButton
              icon="remove"
              onPress={() => changePlayers(-1)}
              disabled={playersNeeded <= MIN_PLAYERS}
            />
            <Text style={styles.stepperValue}>{playersNeeded}</Text>
            <StepperButton
              icon="add"
              onPress={() => changePlayers(1)}
              disabled={playersNeeded >= MAX_PLAYERS}
            />
          </View>
        </Section>

        <TextField
          label="Title (optional)"
          placeholder={defaultTitle}
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />

        <TextField
          label="Notes (optional)"
          placeholder="Skill level, which court, what to bring…"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={MAX_DESCRIPTION}
          style={styles.notes}
          hint={`${description.length}/${MAX_DESCRIPTION}`}
        />

        <Section label="Tags">
          <View style={styles.wrap}>
            {COMMON_TAGS.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                selected={selectedTags.includes(tag)}
                onPress={() => toggleTag(tag)}
              />
            ))}
            {customTags.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                selected
                removable
                onPress={() => toggleTag(tag)}
              />
            ))}
          </View>
          <View style={styles.tagInputRow}>
            <TextInput
              style={styles.tagInput}
              placeholder="Add your own tag"
              placeholderTextColor={COLORS.textFaint}
              value={tagInput}
              onChangeText={setTagInput}
              onSubmitEditing={addCustomTag}
              returnKeyType="done"
              maxLength={30}
            />
            <Button
              title="Add"
              size="sm"
              onPress={addCustomTag}
              disabled={!tagInput.trim()}
            />
          </View>
        </Section>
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

function StepperButton({
  icon,
  onPress,
  disabled,
}: {
  icon: "add" | "remove";
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.stepperButton, disabled && styles.stepperDisabled]}
      accessibilityRole="button"
      accessibilityLabel={icon === "add" ? "More players" : "Fewer players"}
    >
      <Ionicons name={icon} size={20} color={COLORS.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  form: { gap: 18, paddingBottom: 8 },
  section: { gap: 8 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 16 },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperDisabled: { opacity: 0.4 },
  stepperValue: {
    minWidth: 32,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },
  notes: { minHeight: 80, textAlignVertical: "top" },
  tagInputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tagInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  footerHint: { textAlign: "center", fontSize: 12, color: COLORS.textFaint },
  hint: { fontSize: 11, color: COLORS.textFaint },
});
