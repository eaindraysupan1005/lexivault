import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { practiceStatus } from "@/lib/practice";
import { PageSuspense } from "@/components/PageSuspense";

export const metadata: Metadata = { title: "Home" };

async function DashboardContent() {
  const user = await requireUser();
  const [status, counts, recentArtifacts, sorted] = await Promise.all([
    practiceStatus(user.id, user.timezone),
    prisma.userWordProgress.groupBy({ by: ["status"], where: { userId: user.id }, _count: { _all: true } }),
    prisma.aiArtifact.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, type: true, topicTag: true, wordIds: true, createdAt: true } }),
    prisma.userWordProgress.findFirst({ where: { userId: user.id, status: "SORTED" }, orderBy: { updatedAt: "desc" }, select: { word: { select: { slug: true, word: true } } } }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const learned = count("LEARNED");

  return (
    <>
      {status.dueCount > 0 && (
        <Link href="/practice/review" className="mb-8 flex flex-wrap items-center gap-3 rounded-xl bg-hl px-5 py-4 font-semibold text-ink">
          <span aria-hidden>🔁</span>
          <span>
            {status.dueCount} word{status.dueCount === 1 ? " is" : "s are"} due for review today. Answer one question each to keep{" "}
            {status.dueCount === 1 ? "it" : "them"} in your memory.
          </span>
        </Link>
      )}
      {status.dueCount === 0 && status.rescue.count > 0 && !status.rescue.done && (
        <Link href="/practice/rescue" className="mb-8 flex flex-wrap items-center gap-3 rounded-xl bg-hl px-5 py-4 font-semibold text-ink">
          <span aria-hidden>⏳</span>
          <span>
            {status.rescue.count} word{status.rescue.count === 1 ? "" : "s"} from the last two days {status.rescue.count === 1 ? "is" : "are"} starting to fade. Take the
            2-minute rescue quiz.
          </span>
        </Link>
      )}

      <h1 className="text-3xl font-bold">Welcome back{user.name ? `, ${user.name}` : ""}</h1>

      <dl className="mt-6 grid grid-cols-3 gap-3 sm:max-w-lg">
        {[
          ["Day streak", user.streakCount],
          ["In your vault", learned],
          ["In progress", count("SORTED")],
        ].map(([label, n]) => (
          <div key={label as string} className="rounded-xl border border-line bg-card p-4">
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="text-3xl font-bold">{n}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Keep learning</h2>
          {sorted ? (
            <p className="mt-1 text-ink-soft">You started “{sorted.word.word}” but haven&apos;t finished it.</p>
          ) : (
            <p className="mt-1 text-ink-soft">Unlock a new word in about two minutes.</p>
          )}
          <Link href={sorted ? `/learn/${sorted.word.slug}` : "/learn"} className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
            {sorted ? `Finish “${sorted.word.word}”` : "Learn a word"}
          </Link>
        </section>
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Weekly quiz</h2>
          <p className="mt-1 text-ink-soft">
            {status.weekly.done
              ? `Done: ${status.weekly.done.score}/${status.weekly.done.total} this week.`
              : status.weekly.eligible
                ? "This week's quiz is ready."
                : `Opens when you have 5 words in your vault (you have ${learned}).`}
          </p>
          {!status.weekly.done && status.weekly.eligible && (
            <Link href="/practice/weekly" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Take the quiz
            </Link>
          )}
        </section>
      </div>

      {recentArtifacts.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Your recent mind maps and palaces</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {recentArtifacts.map((a) => (
              <li key={a.id}>
                <Link href={`/studio/${a.id}`} className="inline-block rounded-full border border-line bg-card px-3 py-1 hover:border-ink">
                  {a.type === "MIND_MAP" ? "🗺 Mind map" : "🏛 Mind palace"} · {a.wordIds.length} words
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <PageSuspense>
      <DashboardContent />
    </PageSuspense>
  );
}
