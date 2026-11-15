import { useSyncExternalStore } from "react";
import { subscribeToUpcomingGames } from "../lib/games";
import { subscribeToUpcomingTournaments } from "../lib/tournaments";
import { Game } from "../types/game";
import { Tournament } from "../types/tournament";

interface LiveList<T> {
  items: T[];
  loading: boolean;
  error: Error | null;
}

type Subscribe<T> = (
  onItems: (items: T[]) => void,
  onError: (e: Error) => void,
) => () => void;

// Keep the listener alive briefly after the last screen unmounts, so
// navigating between screens doesn't tear down and refetch the feed.
const IDLE_UNSUBSCRIBE_MS = 30 * 1000;

/**
 * One shared Firestore listener per feed, however many components read it.
 * The map, game sheet and spot lists all see the same live data.
 */
function createLiveFeed<T>(subscribeToFeed: Subscribe<T>, label: string) {
  const initial: LiveList<T> = { items: [], loading: true, error: null };
  let state = initial;
  let unsubscribe: (() => void) | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  const setState = (next: LiveList<T>) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (!unsubscribe) {
      unsubscribe = subscribeToFeed(
        (items) => setState({ items, loading: false, error: null }),
        (error) => {
          console.warn(`${label} subscription failed`, error);
          setState({ ...state, loading: false, error });
        },
      );
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0) return;
      idleTimer = setTimeout(() => {
        unsubscribe?.();
        unsubscribe = null;
        state = initial;
      }, IDLE_UNSUBSCRIBE_MS);
    };
  };

  return function useLiveFeed(): LiveList<T> {
    return useSyncExternalStore(subscribe, () => state);
  };
}

/** Live list of upcoming and in-progress games; updates as people join, leave or create games. */
export const useGames = createLiveFeed<Game>(subscribeToUpcomingGames, "Games");

export const useTournaments = createLiveFeed<Tournament>(
  subscribeToUpcomingTournaments,
  "Tournaments",
);
