import "server-only";
import { prisma } from "./db";
import type { PoolItem } from "./quiz";

export type LearnedItem = PoolItem & {
  slug: string;
  definition: string;
  topicTag: string;
  registerBadge: "SPOKEN" | "DISCUSSION" | "FORMAL";
  sentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL" | null;
  mnemonicNote: string | null;
  learnedAt: Date | null;
  seedSynonyms: string[];
};

type Filter = { topic?: string; sentiment?: string; register?: string; learnedSince?: Date; wordIds?: string[] };

/** The user's LEARNED words as quiz/AI-ready items. */
export async function getLearnedPool(userId: string, f: Filter = {}): Promise<LearnedItem[]> {
  const rows = await prisma.userWordProgress.findMany({
    where: {
      userId,
      status: "LEARNED",
      ...(f.sentiment ? { sentimentBucket: f.sentiment as "POSITIVE" } : {}),
      ...(f.learnedSince ? { learnedAt: { gte: f.learnedSince } } : {}),
      ...(f.wordIds ? { wordId: { in: f.wordIds } } : {}),
      word: {
        ...(f.topic ? { topicTag: f.topic } : {}),
        ...(f.register ? { registerBadge: f.register as "SPOKEN" } : {}),
      },
    },
    include: { word: true },
    orderBy: { learnedAt: "desc" },
  });
  return rows.map((r) => ({
    wordId: r.wordId,
    word: r.word.word,
    slug: r.word.slug,
    pos: r.word.pos,
    definition: r.word.definition,
    topicTag: r.word.topicTag,
    registerBadge: r.word.registerBadge,
    sentence: r.personalSentence ?? "",
    collocation: r.userCollocation ?? "",
    synonyms: r.userSynonyms,
    seedSynonyms: r.word.seedSynonyms,
    seedCollocations: r.word.seedCollocations,
    wordFamily: (r.word.wordFamily ?? {}) as Record<string, string>,
    sentiment: r.sentimentBucket,
    mnemonicNote: r.mnemonicNote,
    learnedAt: r.learnedAt,
  }));
}
