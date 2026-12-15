/**
 * DEV ONLY: give a local test account some learned words so practice/studio can be exercised.
 *   npx tsx scripts/dev-fixture.ts student@lexivault.test
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const SENTENCES: Record<string, [string, string[], string, "POSITIVE" | "NEGATIVE" | "NEUTRAL"]> = {
  nutritious: ["nutritious meal", ["healthy", "wholesome"], "My mum always cooks a nutritious meal when I'm revising for exams.", "POSITIVE"],
  craving: ["have a craving for", ["longing", "desire"], "I often have a craving for spicy noodles late at night.", "POSITIVE"],
  bland: ["rather bland", ["tasteless", "insipid"], "I found the hospital food rather bland when I stayed there last year.", "NEGATIVE"],
  processed: ["processed food", ["refined", "artificial"], "I try to avoid processed food because it makes me feel tired.", "NEGATIVE"],
  cuisine: ["local cuisine", ["cooking", "cookery"], "When I travel, I always try the local cuisine first.", "POSITIVE"],
  portion: ["generous portion", ["serving", "helping"], "My favourite café gives me a generous portion of rice every time.", "NEUTRAL"],
};

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("dev only");
  const email = process.argv[2];
  if (!email) throw new Error("usage: dev-fixture.ts <email>");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 1 }) });
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  for (const [slug, [col, syns, sentence, sentiment]] of Object.entries(SENTENCES)) {
    const word = await prisma.word.findUniqueOrThrow({ where: { slug } });
    const data = {
      status: "LEARNED" as const,
      sentimentBucket: sentiment,
      sortLabel: sentiment === "POSITIVE" ? "LOVE_IT" : sentiment === "NEGATIVE" ? "DISLIKE_IT" : "NEUTRAL",
      userCollocation: col,
      userSynonyms: syns,
      personalSentence: sentence,
      learnedAt: new Date(),
      nextReviewAt: new Date(Date.now() + 86_400_000),
    };
    await prisma.userWordProgress.upsert({
      where: { userId_wordId: { userId: user.id, wordId: word.id } },
      create: { userId: user.id, wordId: word.id, ...data },
      update: data,
    });
  }
  console.log(`Gave ${email} ${Object.keys(SENTENCES).length} learned words`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
