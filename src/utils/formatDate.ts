const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

export function formatTime(date: Date | string): string {
  return new Date(date).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "Today", "Tomorrow", or "Sat, Nov 8" */
export function formatDayLabel(date: Date | string, now = Date.now()): string {
  const d = new Date(date);
  // Math.round absorbs the 23/25-hour days around daylight saving changes
  const dayDiff = Math.round(
    (startOfDay(d).getTime() - startOfDay(new Date(now)).getTime()) / DAY,
  );
  if (dayDiff === 0) return "Today";
  if (dayDiff === 1) return "Tomorrow";
  if (dayDiff === -1) return "Yesterday";
  return d.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** "Today · 6:00 PM" */
export function formatWhen(startIso: string, now = Date.now()): string {
  return `${formatDayLabel(startIso, now)} · ${formatTime(startIso)}`;
}

/** "6:00 PM – 7:30 PM" */
export function formatTimeRange(
  startIso: string,
  durationMinutes: number,
): string {
  const end = new Date(new Date(startIso).getTime() + durationMinutes * MINUTE);
  return `${formatTime(startIso)} – ${formatTime(end)}`;
}

/** "in 45 min", "in 2 days", "3 hr ago" */
export function formatRelative(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  if (abs < MINUTE) return diff >= 0 ? "starting now" : "just now";

  let text: string;
  if (abs < HOUR) {
    text = `${Math.round(abs / MINUTE)} min`;
  } else if (abs < DAY) {
    text = `${Math.round(abs / HOUR)} hr`;
  } else {
    const days = Math.round(abs / DAY);
    text = `${days} day${days > 1 ? "s" : ""}`;
  }
  return diff > 0 ? `in ${text}` : `${text} ago`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hr`;
  if (mins === 30) return `${hours}.5 hr`;
  return `${hours} hr ${mins} min`;
}

/** Chat timestamps: "6:02 PM" today, "Nov 3, 6:02 PM" otherwise */
export function formatMessageTime(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  if (isSameDay(d, new Date(now))) return formatTime(d);
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${formatTime(d)}`;
}
