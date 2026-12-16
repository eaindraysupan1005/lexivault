import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getTopic, sortLabelsFor, topicName } from "@/lib/topics";
import { UnlockCard } from "@/components/unlock/UnlockCard";
import { PageSuspense } from "@/components/PageSuspense";
import { getWordPartners } from "@/lib/partners-source";

export const metadata: Metadata = { title: "Unlock a word", robots: { index: false } };

function sample<T>(arr: T[], n: number): T[] {
  return [...arr].sort(() => Math.random() - 0.5).slice(0, n);
}

async function LearnWordPageContent(props: PageProps<"/learn/[slug]">) {
  const { slug } = await props.params;
  const user = await requireUser();
  const word = await prisma.word.findUnique({ where: { slug } });
  if (!word) notFound();
  const [progress, neighbours, partners] = await Promise.all([
    prisma.userWordProgress.findUnique({ where: { userId_wordId: { userId: user.id, wordId: word.id } } }),
    prisma.word.findMany({ where: { topicTag: word.topicTag, id: { not: word.id } }, select: { seedSynonyms: true } }),
    getWordPartners(word),
  ]);
  const topic = getTopic(word.topicTag);
  const labels = sortLabelsFor(topic?.sortPair ?? "LIKE");
  const own = new Set(word.seedSynonyms.map((s) => s.toLowerCase()));
  const distractors = sample(
    neighbours.flatMap((n) => n.seedSynonyms).filter((s) => !own.has(s.toLowerCase())),
    4,
  );
  const chips = sample([...word.seedSynonyms, ...distractors], 8);

  return (
    <UnlockCard
      word={{
        id: word.id,
        word: word.word,
        slug: word.slug,
        pos: word.pos,
        definition: word.definition,
        topicName: topicName(word.topicTag),
        registerBadge: word.registerBadge,
        seedCollocations: word.seedCollocations,
        seedSynonyms: word.seedSynonyms,
        wordFamily: (word.wordFamily ?? {}) as Record<string, string>,
      }}
      userId={user.id}
      labels={labels}
      sortQuestion={topic?.sortPair === "AGREE" ? `What's your view on “${word.word}”?` : `How do you feel about “${word.word}”?`}
      chips={chips}
      partners={partners}
      aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)}
      progress={
        progress
          ? {
              status: progress.status,
              sortLabel: progress.sortLabel,
              userCollocation: progress.userCollocation,
              userSynonyms: progress.userSynonyms,
              personalSentence: progress.personalSentence,
            }
          : null
      }
    />
  );
}

export default function LearnWordPage(props: PageProps<"/learn/[slug]">) {
  return (
    <PageSuspense>
      <LearnWordPageContent {...props} />
    </PageSuspense>
  );
}
