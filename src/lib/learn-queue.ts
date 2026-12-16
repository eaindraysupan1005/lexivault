import "server-only";
import { prisma } from "./db";

/** Next word in a topic the user hasn't learned yet: in-progress words first, then by learnRank (most useful first). */
export async function nextWordSlug(userId: string, topic: string): Promise<string | null> {
  const sorted = await prisma.userWordProgress.findFirst({
    where: { userId, status: "SORTED", word: { topicTag: topic } },
    select: { word: { select: { slug: true } } },
    orderBy: { updatedAt: "asc" },
  });
  if (sorted) return sorted.word.slug;
  const fresh = await prisma.word.findFirst({
    where: { topicTag: topic, progress: { none: { userId, status: { in: ["SORTED", "LEARNED"] } } } },
    select: { slug: true },
    orderBy: [{ learnRank: "asc" }, { word: "asc" }],
  });
  return fresh?.slug ?? null;
}
