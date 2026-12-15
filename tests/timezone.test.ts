import { describe, expect, it } from "vitest";
import { normalizeTimezone } from "@/lib/streak";

describe("normalizeTimezone (review fix)", () => {
  it("accepts real IANA zones and rejects junk", () => {
    expect(normalizeTimezone("Asia/Ho_Chi_Minh")).toBe("Asia/Ho_Chi_Minh");
    expect(normalizeTimezone("Not/AZone")).toBeNull();
    expect(normalizeTimezone("")).toBeNull();
    expect(normalizeTimezone("x".repeat(100))).toBeNull();
  });
});
