import { useEffect, useState } from "react";
import { fetchUserProfiles, getCachedProfiles } from "../lib/users";
import { UserProfile } from "../types/user";

/** Loads profiles for a set of uids (cached), e.g. to show a game's roster. */
export function useUserProfiles(uids: string[]): Map<string, UserProfile> {
  const key = [...new Set(uids)].sort().join(",");
  const [profiles, setProfiles] = useState(() => getCachedProfiles(uids));

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetchUserProfiles(key.split(","))
      .then((result) => {
        if (!cancelled) setProfiles(result);
      })
      .catch((e) => console.warn("Failed to load player profiles", e));
    return () => {
      cancelled = true;
    };
  }, [key]);

  return profiles;
}
