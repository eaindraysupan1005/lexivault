import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  count: vi.fn(),
  create: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: { rateLimitHit: db } }));

import { clientIp, isLimited, LIMITS, recordHit } from "@/lib/rate-limit";

beforeEach(() => vi.clearAllMocks());

describe("clientIp", () => {
  it("uses the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" }))).toBe("1.2.3.4");
  });
  it("prefers x-real-ip, which a visitor can't prepend a fake address to", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4", "x-real-ip": "1.2.3.4" }))).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip, then 'unknown'", () => {
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("LIMITS", () => {
  it("matches the design", () => {
    expect(LIMITS.signinEmail).toEqual({ max: 5, windowMs: 15 * 60_000 });
    expect(LIMITS.signinIp).toEqual({ max: 30, windowMs: 15 * 60_000 });
    expect(LIMITS.signupIp).toEqual({ max: 20, windowMs: 60 * 60_000 });
  });
});

describe("isLimited", () => {
  it("is limited once the count reaches max within the window", async () => {
    db.count.mockResolvedValueOnce(5);
    const before = Date.now();
    expect(await isLimited("k", { max: 5, windowMs: 60_000 })).toBe(true);
    const since: Date = db.count.mock.calls[0][0].where.createdAt.gte;
    expect(db.count.mock.calls[0][0].where.key).toBe("k");
    expect(Math.abs(since.getTime() - (before - 60_000))).toBeLessThan(1000);
  });
  it("is not limited below max", async () => {
    db.count.mockResolvedValueOnce(4);
    expect(await isLimited("k", { max: 5, windowMs: 60_000 })).toBe(false);
  });
});

describe("recordHit", () => {
  it("records the key and prunes rows older than a day", async () => {
    const before = Date.now();
    await recordHit("k");
    expect(db.create).toHaveBeenCalledWith({ data: { key: "k" } });
    const cutoff: Date = db.deleteMany.mock.calls[0][0].where.createdAt.lt;
    expect(Math.abs(cutoff.getTime() - (before - 24 * 60 * 60_000))).toBeLessThan(1000);
  });
});
