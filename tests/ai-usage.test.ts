import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ create: vi.fn(), count: vi.fn(), deleteMany: vi.fn() }));
vi.mock("@/lib/db", () => ({ prisma: { aiUsage: db } }));

import { aiGlobalDailyLimit, reserveAiUse } from "@/lib/ai-usage";

const original = process.env.AI_GLOBAL_DAILY_LIMIT;
beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.AI_GLOBAL_DAILY_LIMIT;
  db.create.mockResolvedValue({ id: "row1" });
});
afterEach(() => {
  if (original === undefined) delete process.env.AI_GLOBAL_DAILY_LIMIT;
  else process.env.AI_GLOBAL_DAILY_LIMIT = original;
});

/** count() is called for the user (where has userId) and for the whole site (no userId). */
function counts(user: number, site: number) {
  db.count.mockImplementation(async ({ where }: { where: { userId?: string } }) => (where.userId ? user : site));
}

describe("aiGlobalDailyLimit", () => {
  it("defaults to 300 and accepts a positive whole number", () => {
    expect(aiGlobalDailyLimit()).toBe(300);
    process.env.AI_GLOBAL_DAILY_LIMIT = "50";
    expect(aiGlobalDailyLimit()).toBe(50);
    for (const bad of ["abc", "0", "-5", "2.5", ""]) {
      process.env.AI_GLOBAL_DAILY_LIMIT = bad;
      expect(aiGlobalDailyLimit()).toBe(300);
    }
  });
});

describe("reserveAiUse", () => {
  it("allows a call under both limits", async () => {
    counts(3, 100);
    expect(await reserveAiUse("u1", "TUTOR_SENTENCE")).toEqual({ ok: true, id: "row1" });
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it("backs out when the user is over their 10 a day", async () => {
    counts(11, 100);
    expect(await reserveAiUse("u1", "MIND_MAP")).toEqual({ ok: false, reason: "USER" });
    expect(db.deleteMany).toHaveBeenCalledWith({ where: { id: "row1" } });
  });

  it("backs out when the whole site is over its daily cap", async () => {
    counts(3, 301);
    expect(await reserveAiUse("u1", "MIND_MAP")).toEqual({ ok: false, reason: "SITE" });
    expect(db.deleteMany).toHaveBeenCalledWith({ where: { id: "row1" } });
  });

  it("uses the configured site cap", async () => {
    process.env.AI_GLOBAL_DAILY_LIMIT = "50";
    counts(3, 51);
    expect(await reserveAiUse("u1", "MIND_MAP")).toEqual({ ok: false, reason: "SITE" });
  });
});
