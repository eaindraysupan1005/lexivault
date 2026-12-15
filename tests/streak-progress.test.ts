import { describe, expect, it } from "vitest";
import { nextStreak } from "@/lib/streak";
import { assertCanComplete } from "@/lib/progress";

const d = (s: string) => new Date(s);

describe("nextStreak", () => {
  it("starts at 1", () => {
    expect(nextStreak({ count: 0, lastActiveAt: null }, d("2026-12-15T10:00Z"), "UTC").count).toBe(1);
  });
  it("keeps count on same day", () => {
    expect(nextStreak({ count: 3, lastActiveAt: d("2026-12-15T08:00Z") }, d("2026-12-15T22:00Z"), "UTC").count).toBe(3);
  });
  it("increments on next day", () => {
    expect(nextStreak({ count: 3, lastActiveAt: d("2026-12-14T23:00Z") }, d("2026-12-15T01:00Z"), "UTC").count).toBe(4);
  });
  it("resets after a gap", () => {
    expect(nextStreak({ count: 3, lastActiveAt: d("2026-12-12T10:00Z") }, d("2026-12-15T10:00Z"), "UTC").count).toBe(1);
  });
  it("uses the user's timezone", () => {
    expect(
      nextStreak({ count: 3, lastActiveAt: d("2026-12-14T20:00Z") }, d("2026-12-15T02:00Z"), "Asia/Dhaka").count,
    ).toBe(3);
  });
  it("handles month/year boundaries", () => {
    expect(nextStreak({ count: 5, lastActiveAt: d("2026-12-31T12:00Z") }, d("2027-01-01T12:00Z"), "UTC").count).toBe(6);
  });
});

describe("assertCanComplete", () => {
  const ready = { userId: "u1", status: "SORTED", userCollocation: "a b", userSynonyms: ["x", "y"] };
  it("rejects missing progress", () => {
    expect(() => assertCanComplete(null, "u1")).toThrow("NOT_READY");
  });
  it("rejects other users", () => {
    expect(() => assertCanComplete({ ...ready, userId: "u2" }, "u1")).toThrow("FORBIDDEN");
  });
  it("rejects incomplete recall", () => {
    expect(() => assertCanComplete({ ...ready, userCollocation: null, userSynonyms: [] }, "u1")).toThrow("NOT_READY");
    expect(() => assertCanComplete({ ...ready, userSynonyms: ["x"] }, "u1")).toThrow("NOT_READY");
  });
  it("rejects NEW status", () => {
    expect(() => assertCanComplete({ ...ready, status: "NEW" }, "u1")).toThrow("NOT_READY");
  });
  it("accepts ready progress", () => {
    expect(() => assertCanComplete(ready, "u1")).not.toThrow();
  });
});
