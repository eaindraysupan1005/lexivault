import "server-only";
import { prisma } from "./db";
import { AI_DAILY_LIMIT } from "./ai";

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function aiUsesToday(userId: string): Promise<number> {
  return prisma.aiUsage.count({ where: { userId, createdAt: { gte: startOfUtcDay() } } });
}

/**
 * Reserve one AI call before making it, so parallel requests can't overshoot the daily cap.
 * Insert first, then count: a request whose row lands after the limit sees more than the limit and backs out.
 * Returns the reservation id, or null when the cap is reached.
 */
export async function reserveAiUse(userId: string, kind: string): Promise<string | null> {
  const row = await prisma.aiUsage.create({ data: { userId, kind } });
  const used = await prisma.aiUsage.count({ where: { userId, createdAt: { gte: startOfUtcDay() } } });
  if (used > AI_DAILY_LIMIT) {
    await releaseAiUse(row.id);
    return null;
  }
  return row.id;
}

/** Give a reservation back (the call failed or its output was unusable). */
export async function releaseAiUse(id: string): Promise<void> {
  await prisma.aiUsage.deleteMany({ where: { id } });
}
