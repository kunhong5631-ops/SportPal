import { StyleSheet, View } from "react-native";
import { Sport } from "../../types/game";
import {
  SPORT_COLORS,
  SPORT_ICONS,
  SPORT_LABELS,
  SPORTS,
} from "../../utils/constants";
import Chip from "../ui/Chip";

interface SportPickerProps {
  value: Sport;
  onChange: (sport: Sport) => void;
}

export default function SportPicker({ value, onChange }: SportPickerProps) {
  return (
    <View style={styles.grid}>
      {SPORTS.map((s) => (
        <Chip
          key={s}
          label={SPORT_LABELS[s]}
          icon={SPORT_ICONS[s]}
          color={SPORT_COLORS[s]}
          selected={value === s}
          onPress={() => onChange(s)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
