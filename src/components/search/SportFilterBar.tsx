import { ScrollView, StyleSheet } from "react-native";
import { Sport } from "../../types/game";
import {
  COLORS,
  SPORT_COLORS,
  SPORT_ICONS,
  SPORT_LABELS,
  SPORTS,
} from "../../utils/constants";
import Chip from "../ui/Chip";

interface SportFilterBarProps {
  selectedSport: Sport | null;
  onSelectSport: (sport: Sport | null) => void;
}

export default function SportFilterBar({
  selectedSport,
  onSelectSport,
}: SportFilterBarProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      <Chip
        label="All"
        floating
        color={COLORS.dark}
        selected={selectedSport === null}
        onPress={() => onSelectSport(null)}
      />
      {SPORTS.map((sport) => (
        <Chip
          key={sport}
          label={SPORT_LABELS[sport]}
          icon={SPORT_ICONS[sport]}
          color={SPORT_COLORS[sport]}
          floating
          selected={selectedSport === sport}
          // tapping the active sport again clears the filter
          onPress={() => onSelectSport(selectedSport === sport ? null : sport)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    gap: 8,
    paddingVertical: 4,
  },
});
