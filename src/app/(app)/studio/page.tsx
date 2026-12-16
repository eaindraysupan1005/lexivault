import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getLearnedPool } from "@/lib/pool";
import { topicName } from "@/lib/topics";
import { AI_DAILY_LIMIT } from "@/lib/ai";
import { studioConfigured } from "@/lib/studio-ai";
import { aiUsesToday } from "@/lib/ai-usage";
import { PageSuspense } from "@/components/PageSuspense";
import { WordPicker } from "@/components/WordPicker";

export const metadata: Metadata = { title: "Studio" };

async function StudioContent() {
  const user = await requireUser();
  const [pool, artifacts, used] = await Promise.all([
    getLearnedPool(user.id),
    prisma.aiArtifact.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true, type: true, wordIds: true, topicTag: true, createdAt: true } }),
    aiUsesToday(user.id),
  ]);
  const enabled = studioConfigured();

  return (
    <>
      <h1 className="text-3xl font-bold">Studio</h1>
      <p className="mt-2 max-w-[42rem] text-ink-soft">
        Turn your learned words into a mind map or a memory palace. Loved words go into bright rooms and disliked words into gloomy ones, with
        stories built from your own sentences.
      </p>
      {enabled && <p className="mt-1 text-sm text-ink-soft">AI generations used today: {used}/{AI_DAILY_LIMIT}</p>}

      <div className="mt-6">
        {!enabled ? (
          <p className="rounded-xl border border-line bg-card p-5">AI generation isn&apos;t set up on this site yet. Add a Gemini API key (GEMINI_API_KEY) to enable it.</p>
        ) : pool.length < 5 ? (
          <div className="rounded-xl border-2 border-dashed border-line p-6">
            <p className="font-semibold">You need at least 5 words in your vault to build a map or palace.</p>
            <p className="mt-1 text-ink-soft">You have {pool.length}.</p>
            <Link href="/learn" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Learn more words
            </Link>
          </div>
        ) : (
          <WordPicker words={pool.map((p) => ({ wordId: p.wordId, word: p.word, topic: p.topicTag, topicName: topicName(p.topicTag), sentiment: p.sentiment }))} />
        )}
      </div>

      {artifacts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Saved</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {artifacts.map((a) => (
              <li key={a.id}>
                <Link href={`/studio/${a.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-card p-4 hover:border-ink">
                  <span aria-hidden className="text-2xl">
                    {a.type === "MIND_MAP" ? "🗺" : "🏛"}
                  </span>
                  <span>
                    <span className="block font-semibold">
                      {a.type === "MIND_MAP" ? "Mind map" : "Mind palace"}
                      {a.topicTag ? `: ${topicName(a.topicTag)}` : ""}
                    </span>
                    <span className="block text-sm text-ink-soft">
                      {a.wordIds.length} words · {a.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function StudioPage() {
  return (
    <PageSuspense>
      <StudioContent />
    </PageSuspense>
  );
}
