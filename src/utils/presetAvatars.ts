// Using simple emoji-based presets for zero-asset simplicity — swap for real illustration URLs/images later if desired
export const PRESET_AVATARS: { id: string; emoji: string; color: string }[] = [
  { id: "preset-1", emoji: "🏀", color: "#F97316" },
  { id: "preset-2", emoji: "⚽", color: "#22C55E" },
  { id: "preset-3", emoji: "🎾", color: "#EAB308" },
  { id: "preset-4", emoji: "🏐", color: "#EC4899" },
  { id: "preset-5", emoji: "🏓", color: "#3B82F6" },
  { id: "preset-6", emoji: "🔥", color: "#DC2626" },
  { id: "preset-7", emoji: "⭐", color: "#8B5CF6" },
  { id: "preset-8", emoji: "🐐", color: "#111827" },
];

export function getPresetById(id: string) {
  return PRESET_AVATARS.find((p) => p.id === id) ?? PRESET_AVATARS[0];
}
