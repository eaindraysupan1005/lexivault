import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "./db";

/** Public, user-independent word data. Cached for a day (ISR-equivalent). */

export async function getWordBySlug(slug: string) {
  "use cache";
  cacheLife("days");
  cacheTag("words");
  return prisma.word.findUnique({ where: { slug } });
}

export async function getWordsByTopic(topic: string) {
  "use cache";
  cacheLife("days");
  cacheTag("words");
  return prisma.word.findMany({ where: { topicTag: topic }, orderBy: { word: "asc" } });
}

export async function getAllWordSlugs() {
  "use cache";
  cacheLife("days");
  cacheTag("words");
  return prisma.word.findMany({ select: { slug: true, topicTag: true }, orderBy: { slug: "asc" } });
}

export async function getTopicCounts() {
  "use cache";
  cacheLife("days");
  cacheTag("words");
  const rows = await prisma.word.groupBy({ by: ["topicTag"], _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.topicTag, r._count._all])) as Record<string, number>;
}

export async function getRelatedWords(topic: string, excludeSlug: string) {
  "use cache";
  cacheLife("days");
  cacheTag("words");
  return prisma.word.findMany({
    where: { topicTag: topic, slug: { not: excludeSlug } },
    select: { word: true, slug: true },
    take: 6,
    orderBy: { word: "asc" },
  });
}
