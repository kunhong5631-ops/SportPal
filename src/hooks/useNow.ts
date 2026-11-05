import { useEffect, useState } from "react";

/** Current time that re-renders every `intervalMs`, so statuses like "starting soon" stay fresh. */
export function useNow(intervalMs = 60 * 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
