import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useDebounce } from "../../hooks/useDebounce";
import { searchUsersByName } from "../../lib/users";
import { useAuth } from "../../store/AuthContext";
import { UserProfile } from "../../types/user";
import { COLORS } from "../../utils/constants";
import Avatar from "../ui/Avatar";
import TextField from "../ui/TextField";

interface PlayerSearchProps {
  onSelect: (user: UserProfile) => void;
  /** Never shown (e.g. yourself, people already picked) */
  hiddenIds?: string[];
  /** Shown greyed out with a reason (e.g. already registered) */
  unavailable?: { ids: string[]; label: string };
  placeholder?: string;
}

/** Name search over SportPals users, used to pick teammates or scorekeepers. */
export default function PlayerSearch({
  onSelect,
  hiddenIds = [],
  unavailable,
  placeholder = "Search players by name",
}: PlayerSearchProps) {
  const [searchText, setSearchText] = useState("");
  const query = useDebounce(searchText.trim(), 300);
  const [results, setResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const { blockedUserIds } = useAuth();

  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    searchUsersByName(query)
      .then((users) => {
        if (!cancelled) setResults(users);
      })
      .catch((e) => console.warn("Player search failed", e))
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const visible = results.filter(
    (u) => !hiddenIds.includes(u.uid) && !blockedUserIds.includes(u.uid),
  );

  const select = (user: UserProfile) => {
    onSelect(user);
    setSearchText("");
    setResults([]);
  };

  return (
    <View style={styles.container}>
      <TextField
        placeholder={placeholder}
        value={searchText}
        onChangeText={setSearchText}
        autoCorrect={false}
        autoCapitalize="none"
      />
      {searching && <ActivityIndicator style={styles.spinner} />}
      {visible.map((u) => {
        const blocked = unavailable?.ids.includes(u.uid) ?? false;
        return (
          <Pressable
            key={u.uid}
            style={[styles.row, blocked && styles.blocked]}
            onPress={() => select(u)}
            disabled={blocked}
          >
            <Avatar profile={u} size={32} />
            <Text style={styles.name}>{u.displayName}</Text>
            {blocked && <Text style={styles.reason}>{unavailable?.label}</Text>}
          </Pressable>
        );
      })}
      {!searching && query && visible.length === 0 && (
        <Text style={styles.hint}>No players found.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  spinner: { marginVertical: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  blocked: { opacity: 0.5 },
  name: { flex: 1, fontSize: 14, color: COLORS.text },
  reason: { fontSize: 11, color: COLORS.textMuted },
  hint: { fontSize: 12, color: COLORS.textFaint },
});
