import { StyleSheet, Text, View } from "react-native";

interface PillProps {
  label: string;
  color: string;
  background: string;
}

export default function Pill({ label, color, background }: PillProps) {
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  text: { fontSize: 11, fontWeight: "700" },
});
