import "server-only";
import { prisma } from "./db";
import { nextStreak } from "./streak";

/** Record learning activity for today and update the streak. */
export async function touchStreak(userId: string): Promise<number> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { streakCount: true, lastActiveAt: true, timezone: true },
  });
  const next = nextStreak({ count: user.streakCount, lastActiveAt: user.lastActiveAt }, new Date(), user.timezone);
  await prisma.user.update({ where: { id: userId }, data: { streakCount: next.count, lastActiveAt: next.lastActiveAt } });
  return next.count;
}
