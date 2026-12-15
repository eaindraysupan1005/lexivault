import "server-only";
import { prisma } from "./db";
import { AI_DAILY_LIMIT } from "./ai";

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function aiUsesToday(userId: string): Promise<number> {
  return prisma.aiUsage.count({ where: { userId, createdAt: { gte: startOfUtcDay() } } });
}

export async function canUseAi(userId: string): Promise<boolean> {
  return (await aiUsesToday(userId)) < AI_DAILY_LIMIT;
}

export async function recordAiUse(userId: string, kind: string): Promise<void> {
  await prisma.aiUsage.create({ data: { userId, kind } });
}
