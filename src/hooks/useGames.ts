import { useEffect, useState } from "react";
import { subscribeToUpcomingGames } from "../lib/games";
import { subscribeToUpcomingTournaments } from "../lib/tournaments";
import { Game } from "../types/game";
import { Tournament } from "../types/tournament";

interface LiveList<T> {
  items: T[];
  loading: boolean;
  error: Error | null;
}

/** Live list of upcoming and in-progress games; updates as people join, leave or create games. */
export function useGames(): LiveList<Game> {
  const [state, setState] = useState<LiveList<Game>>({
    items: [],
    loading: true,
    error: null,
  });

  useEffect(
    () =>
      subscribeToUpcomingGames(
        (items) => setState({ items, loading: false, error: null }),
        (error) => {
          console.warn("Games subscription failed", error);
          setState((s) => ({ ...s, loading: false, error }));
        },
      ),
    [],
  );

  return state;
}

export function useTournaments(): LiveList<Tournament> {
  const [state, setState] = useState<LiveList<Tournament>>({
    items: [],
    loading: true,
    error: null,
  });

  useEffect(
    () =>
      subscribeToUpcomingTournaments(
        (items) => setState({ items, loading: false, error: null }),
        (error) => {
          console.warn("Tournaments subscription failed", error);
          setState((s) => ({ ...s, loading: false, error }));
        },
      ),
    [],
  );

  return state;
}
