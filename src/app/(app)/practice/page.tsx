import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { practiceStatus, WEEKLY_MIN_WORDS } from "@/lib/practice";
import { PageSuspense } from "@/components/PageSuspense";

export const metadata: Metadata = { title: "Practice" };

async function PracticeContent() {
  const user = await requireUser();
  const s = await practiceStatus(user.id, user.timezone);
  return (
    <>
      <h1 className="text-3xl font-bold">Practice</h1>
      <p className="mt-2 text-ink-soft">Every question is built from the words in your vault.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Review</h2>
          <p className="mt-1 text-sm text-ink-soft">Words come back just before you&apos;d forget them: after 1 day, 3 days, a week, then longer.</p>
          {s.dueCount > 0 ? (
            <Link href="/practice/review" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Review {s.dueCount} word{s.dueCount === 1 ? "" : "s"}
            </Link>
          ) : s.learnedCount > 0 ? (
            <p className="mt-4 font-semibold text-pos">All caught up for today.</p>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">Words you unlock come back here the next day.</p>
          )}
        </section>
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Weekly quiz</h2>
          <p className="mt-1 text-sm text-ink-soft">10 questions: fill the gap in your own sentences, collocations, word forms and synonyms.</p>
          {s.weekly.done ? (
            <p className="mt-4 font-semibold text-pos">
              Done this week: {s.weekly.done.score}/{s.weekly.done.total}. A new quiz opens on Monday.
            </p>
          ) : s.weekly.eligible ? (
            <Link href="/practice/weekly" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Take this week&apos;s quiz
            </Link>
          ) : (
            <p className="mt-4 text-sm">
              Unlock {WEEKLY_MIN_WORDS - s.learnedCount} more word{WEEKLY_MIN_WORDS - s.learnedCount === 1 ? "" : "s"} to open it.{" "}
              <Link href="/learn" className="font-semibold underline underline-offset-4">
                Learn now
              </Link>
            </p>
          )}
        </section>
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">24-hour rescue</h2>
          <p className="mt-1 text-sm text-ink-soft">A 5-question check on words you unlocked in the last two days.</p>
          {s.rescue.done ? (
            <p className="mt-4 font-semibold text-pos">Done for today.</p>
          ) : s.rescue.count > 0 ? (
            <Link href="/practice/rescue" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Rescue {s.rescue.count} recent word{s.rescue.count === 1 ? "" : "s"}
            </Link>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">No recent words. Unlock a word today and come back tomorrow.</p>
          )}
        </section>
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Flashcards</h2>
          <p className="mt-1 text-sm text-ink-soft">See your clue, say the word, flip to check your sentence.</p>
          {s.learnedCount > 0 ? (
            <Link href="/practice/flashcards" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Open flashcards
            </Link>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">Your cards appear here once you unlock a word.</p>
          )}
        </section>
      </div>
    </>
  );
}

export default function PracticePage() {
  return (
    <PageSuspense>
      <PracticeContent />
    </PageSuspense>
  );
}
