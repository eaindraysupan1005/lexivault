export function localDay(d: Date, tz: string): string {
  let zone = tz;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: zone });
  } catch {
    zone = "UTC";
  }
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

export function nextStreak(
  prev: { count: number; lastActiveAt: Date | null },
  now: Date,
  tz: string,
): { count: number; lastActiveAt: Date } {
  if (!prev.lastActiveAt || prev.count <= 0) return { count: 1, lastActiveAt: now };
  const diff = dayDiff(localDay(prev.lastActiveAt, tz), localDay(now, tz));
  if (diff <= 0) return { count: prev.count, lastActiveAt: now };
  if (diff === 1) return { count: prev.count + 1, lastActiveAt: now };
  return { count: 1, lastActiveAt: now };
}

/** A valid IANA time zone name, or null. */
export function normalizeTimezone(tz: string): string | null {
  if (!tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}
