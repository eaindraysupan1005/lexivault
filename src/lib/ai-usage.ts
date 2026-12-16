import "server-only";
import { prisma } from "./db";
import { AI_DAILY_LIMIT } from "./ai";

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function aiUsesToday(userId: string): Promise<number> {
  return prisma.aiUsage.count({ where: { userId, createdAt: { gte: startOfUtcDay() } } });
}

const DEFAULT_GLOBAL_DAILY_LIMIT = 300;

/** AI calls allowed per UTC day across all users: AI_GLOBAL_DAILY_LIMIT if it's a positive whole number, else 300. */
export function aiGlobalDailyLimit(): number {
  const n = Number(process.env.AI_GLOBAL_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_GLOBAL_DAILY_LIMIT;
}

export type AiReservation = { ok: true; id: string } | { ok: false; reason: "USER" | "SITE" };

/**
 * Reserve one AI call before making it, so parallel requests can't overshoot the daily caps.
 * Insert first, then count: a request whose row lands after a limit sees more than the limit and backs out.
 * Two caps: the user's own (AI_DAILY_LIMIT) and the whole site's (aiGlobalDailyLimit), which bounds the bill
 * however many accounts exist.
 */
export async function reserveAiUse(userId: string, kind: string): Promise<AiReservation> {
  const row = await prisma.aiUsage.create({ data: { userId, kind } });
  const since = startOfUtcDay();
  const [mine, site] = await Promise.all([
    prisma.aiUsage.count({ where: { userId, createdAt: { gte: since } } }),
    prisma.aiUsage.count({ where: { createdAt: { gte: since } } }),
  ]);
  const reason = mine > AI_DAILY_LIMIT ? "USER" : site > aiGlobalDailyLimit() ? "SITE" : null;
  if (reason) {
    await releaseAiUse(row.id);
    return { ok: false, reason };
  }
  return { ok: true, id: row.id };
}

/** Give a reservation back (the call failed or its output was unusable). */
export async function releaseAiUse(id: string): Promise<void> {
  await prisma.aiUsage.deleteMany({ where: { id } });
}
