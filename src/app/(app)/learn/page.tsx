import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { TOPICS } from "@/lib/topics";
import { nextWordSlug } from "@/lib/learn-queue";
import { PageSuspense } from "@/components/PageSuspense";

export const metadata: Metadata = { title: "Learn" };

async function LearnPageContent() {
  const user = await requireUser();
  const [totals, mine] = await Promise.all([
    prisma.word.groupBy({ by: ["topicTag"], _count: { _all: true } }),
    prisma.userWordProgress.findMany({
      where: { userId: user.id, status: { in: ["SORTED", "LEARNED"] } },
      select: { status: true, word: { select: { topicTag: true, word: true, slug: true } } },
    }),
  ]);
  const total = Object.fromEntries(totals.map((t) => [t.topicTag, t._count._all]));
  const next = Object.fromEntries(await Promise.all(TOPICS.map(async (t) => [t.slug, await nextWordSlug(user.id, t.slug)])));
  const inProgress = mine.filter((m) => m.status === "SORTED");

  return (
    <>
      <h1 className="text-3xl font-bold">Learn</h1>
      <p className="mt-2 max-w-[40rem] text-ink-soft">
        Pick a topic. Each word takes about two minutes: sort it, pair it, then write a sentence about your life.
      </p>

      {inProgress.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold">Words you started</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {inProgress.map((p) => (
              <li key={p.word.slug}>
                <Link href={`/learn/${p.word.slug}`} className="inline-block rounded-full border border-ink/40 bg-card px-3 py-1 hover:border-ink">
                  Finish “{p.word.word}”
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {TOPICS.map((t) => {
          const learned = mine.filter((m) => m.status === "LEARNED" && m.word.topicTag === t.slug).length;
          const all = total[t.slug] ?? 0;
          const pct = all ? Math.round((learned / all) * 100) : 0;
          const nextSlug = next[t.slug];
          return (
            <li key={t.slug} className="rounded-xl border border-line bg-card p-5">
              <div className="flex items-center gap-3">
                <span aria-hidden className="text-2xl">
                  {t.emoji}
                </span>
                <h2 className="text-lg font-semibold">{t.name}</h2>
                <span className="ml-auto text-sm text-ink-soft">
                  {learned}/{all} learned
                </span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-paper" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.name} progress`}>
                <div className="h-2 rounded-full bg-hl" style={{ width: `${pct}%` }} />
              </div>
              {nextSlug ? (
                <Link href={`/learn/${nextSlug}`} className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
                  {learned === 0 ? "Start" : "Continue"}
                </Link>
              ) : (
                <p className="mt-4 text-sm font-medium text-pos">Every word in this topic is in your vault.</p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function LearnPage() {
  return (
    <PageSuspense>
      <LearnPageContent />
    </PageSuspense>
  );
}
