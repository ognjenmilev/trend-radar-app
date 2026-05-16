export function timeAgo(dateStr: string): string {
  // Timestamps from SQLite datetime('now') look like "2026-04-20 11:49:12" (no tz → treat as UTC).
  // Timestamps from RSS published_at are already ISO 8601 with Z or ±HH:MM.
  const hasTZ = /Z$|[+-]\d\d:?\d\d$/.test(dateStr);
  const ms = Date.now() - new Date(hasTZ ? dateStr : dateStr + "Z").getTime();
  if (isNaN(ms)) return "just now";
  const min = Math.round(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hrs = Math.round(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export function isInQuietWindow(
  now: Date,
  tz: string,
  from: string | null,
  to: string | null,
): boolean {
  if (!from || !to) return false;

  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  const toMinutes = (s: string): number => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  };

  const nowMin = toMinutes(hhmm);
  const fromMin = toMinutes(from);
  const toMin = toMinutes(to);

  // Crosses midnight (e.g. 18:00 → 06:00): active when before "to" or after "from".
  if (fromMin > toMin) return nowMin >= fromMin || nowMin < toMin;
  // Same-day window (e.g. 09:00 → 17:00).
  return nowMin >= fromMin && nowMin < toMin;
}
