/**
 * Spaced repetition: a simplified SM-2 with pass/fail grades (every review here is a quiz answer).
 * A word is first reviewed 1 day after it is learned, then after 3 and 7 days, then each
 * interval is the last one times the word's ease (2.5 to start): 1 → 3 → 7 → 18 → 45 → …
 * A wrong answer brings the word back tomorrow and makes it a little "harder" (lower ease),
 * so it climbs back more slowly.
 */

export const START_EASE = 2.5;
export const MIN_EASE = 1.3;
export const EASE_PENALTY = 0.2;
export const MAX_INTERVAL_DAYS = 365;
const DAY_MS = 86_400_000;

export type ReviewState = { easeFactor: number; intervalDays: number };
export type ReviewUpdate = ReviewState & { nextReviewAt: Date };

/** The interval after a correct review. */
export function nextInterval(intervalDays: number, easeFactor: number): number {
  if (intervalDays < 3) return 3;
  if (intervalDays < 7) return 7;
  return Math.min(MAX_INTERVAL_DAYS, Math.round(intervalDays * easeFactor));
}

/** Schedule after a review answered correctly or not. */
export function scheduleReview(state: ReviewState, correct: boolean, now: Date): ReviewUpdate {
  const ease = Number.isFinite(state.easeFactor) && state.easeFactor > 0 ? state.easeFactor : START_EASE;
  if (!correct) {
    return { easeFactor: Math.max(MIN_EASE, round2(ease - EASE_PENALTY)), intervalDays: 1, nextReviewAt: addDays(now, 1) };
  }
  const intervalDays = nextInterval(Math.max(1, state.intervalDays || 1), ease);
  return { easeFactor: ease, intervalDays, nextReviewAt: addDays(now, intervalDays) };
}

/** First schedule for a word that was just learned: review tomorrow. */
export function firstReview(now: Date): ReviewUpdate {
  return { easeFactor: START_EASE, intervalDays: 1, nextReviewAt: addDays(now, 1) };
}

/**
 * A word is due once its review time falls on or before the user's local today, so a word
 * learned at 9pm is due from the start of the next day, not at 9pm. No schedule counts as due.
 */
export function isDue(nextReviewAt: Date | null, cutoff: Date): boolean {
  return !nextReviewAt || nextReviewAt.getTime() < cutoff.getTime();
}

/** One verdict per word: a word counts as remembered only if every question about it was right. */
export function verdictsByWord(results: { wordId: string; correct: boolean }[]): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (const r of results) out.set(r.wordId, (out.get(r.wordId) ?? true) && r.correct);
  return out;
}

/** The instant the user's next local day starts (the cutoff for "due today"). */
export function startOfNextLocalDay(now: Date, tz: string): Date {
  const zone = validZone(tz);
  const parts = localParts(now, zone);
  // Midnight of the next local day, first guessed as UTC, then corrected by the zone's offset.
  const guess = Date.UTC(parts.year, parts.month - 1, parts.day + 1);
  let t = guess - offsetMs(guess, zone);
  // A second pass handles a DST change between the guess and the real instant.
  t = guess - offsetMs(t, zone);
  return new Date(t);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function validZone(tz: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

function localParts(t: Date | number, zone: string) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second };
}

/** How far the zone's wall clock is ahead of UTC at instant t. */
function offsetMs(t: number, zone: string): number {
  const p = localParts(t, zone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(t / 1000) * 1000;
}
