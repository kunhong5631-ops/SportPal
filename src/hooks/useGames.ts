import { onAuthStateChanged } from "@react-native-firebase/auth";
import { useSyncExternalStore } from "react";
import { auth } from "../lib/firebase";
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
 *
 * The feed follows sign-in state: security rules only let signed-in users
 * read games, so it stops on sign-out and restarts on the next sign-in.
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

  const start = () => {
    if (unsubscribe || !auth.currentUser) return;
    unsubscribe = subscribeToFeed(
      (items) => setState({ items, loading: false, error: null }),
      (error) => {
        // Firestore ends a listener after an error, so allow a fresh start later
        unsubscribe = null;
        // Being cut off by signing out is expected; don't report it
        if (!auth.currentUser) return;
        console.warn(`${label} subscription failed`, error);
        setState({ ...state, loading: false, error });
      },
    );
  };

  const stop = () => {
    unsubscribe?.();
    unsubscribe = null;
    state = initial;
  };

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      stop();
      listeners.forEach((listener) => listener());
    } else if (listeners.size > 0) {
      start();
    }
  });

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    // Restart a feed that previously failed (e.g. was offline) when a screen opens
    if (state.error) state = initial;
    start();
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0) return;
      idleTimer = setTimeout(stop, IDLE_UNSUBSCRIBE_MS);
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
