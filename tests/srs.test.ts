import { describe, expect, it } from "vitest";
import { firstReview, isDue, MIN_EASE, scheduleReview, startOfNextLocalDay, verdictsByWord } from "@/lib/srs";

const d = (s: string) => new Date(s);
const DAY = 86_400_000;

describe("scheduleReview", () => {
  const now = d("2026-12-16T10:00Z");

  it("climbs 1 → 3 → 7 → 18 → 45 days on correct answers", () => {
    let state = firstReview(now);
    const seen = [state.intervalDays];
    for (let i = 0; i < 4; i++) {
      state = scheduleReview(state, true, now);
      seen.push(state.intervalDays);
    }
    expect(seen).toEqual([1, 3, 7, 18, 45]);
  });

  it("sets the next review that many days ahead", () => {
    const r = scheduleReview({ easeFactor: 2.5, intervalDays: 3 }, true, now);
    expect(r.nextReviewAt.getTime() - now.getTime()).toBe(7 * DAY);
  });

  it("brings a missed word back tomorrow and lowers its ease", () => {
    const r = scheduleReview({ easeFactor: 2.5, intervalDays: 45 }, false, now);
    expect(r.intervalDays).toBe(1);
    expect(r.easeFactor).toBe(2.3);
    expect(r.nextReviewAt.getTime() - now.getTime()).toBe(DAY);
  });

  it("never drops ease below the minimum", () => {
    expect(scheduleReview({ easeFactor: 1.35, intervalDays: 1 }, false, now).easeFactor).toBe(MIN_EASE);
  });

  it("grows more slowly after misses", () => {
    expect(scheduleReview({ easeFactor: 1.5, intervalDays: 10 }, true, now).intervalDays).toBe(15);
  });

  it("caps intervals at a year", () => {
    expect(scheduleReview({ easeFactor: 2.5, intervalDays: 300 }, true, now).intervalDays).toBe(365);
  });

  it("recovers from a bad stored ease", () => {
    expect(scheduleReview({ easeFactor: 0, intervalDays: 7 }, true, now).intervalDays).toBe(18);
  });
});

describe("isDue", () => {
  const cutoff = d("2026-12-17T00:00Z");
  it("treats no schedule as due", () => expect(isDue(null, cutoff)).toBe(true));
  it("is due before the cutoff", () => expect(isDue(d("2026-12-16T21:00Z"), cutoff)).toBe(true));
  it("is not due from the cutoff on", () => expect(isDue(d("2026-12-17T00:00Z"), cutoff)).toBe(false));
});

describe("startOfNextLocalDay", () => {
  it("is the next UTC midnight in UTC", () => {
    expect(startOfNextLocalDay(d("2026-12-16T10:00Z"), "UTC").toISOString()).toBe("2026-12-17T00:00:00.000Z");
  });
  it("uses the user's zone (ahead of UTC)", () => {
    // 20:00Z on the 16th is 02:00 on the 17th in Dhaka (UTC+6), so the cutoff is midnight on the 18th there.
    expect(startOfNextLocalDay(d("2026-12-16T20:00Z"), "Asia/Dhaka").toISOString()).toBe("2026-12-17T18:00:00.000Z");
  });
  it("uses the user's zone (behind UTC)", () => {
    expect(startOfNextLocalDay(d("2026-12-16T03:00Z"), "America/New_York").toISOString()).toBe("2026-12-16T05:00:00.000Z");
  });
  it("handles a DST change", () => {
    // New York springs forward on 2027-03-14; midnight on the 15th is 04:00Z (EDT).
    expect(startOfNextLocalDay(d("2027-03-14T12:00Z"), "America/New_York").toISOString()).toBe("2027-03-15T04:00:00.000Z");
  });
  it("handles a half-hour zone across a year end", () => {
    expect(startOfNextLocalDay(d("2026-12-31T12:00Z"), "Asia/Kolkata").toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("falls back to UTC for an unknown zone", () => {
    expect(startOfNextLocalDay(d("2026-12-16T10:00Z"), "Not/AZone").toISOString()).toBe("2026-12-17T00:00:00.000Z");
  });
});

describe("verdictsByWord", () => {
  it("counts a word as remembered only if every question about it was right", () => {
    const v = verdictsByWord([
      { wordId: "a", correct: true },
      { wordId: "b", correct: true },
      { wordId: "a", correct: false },
      { wordId: "b", correct: true },
    ]);
    expect(v.get("a")).toBe(false);
    expect(v.get("b")).toBe(true);
  });
});
