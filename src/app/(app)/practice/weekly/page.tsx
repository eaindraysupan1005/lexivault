import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { buildWeekly, practiceStatus, WEEKLY_MIN_WORDS } from "@/lib/practice";
import { PageSuspense } from "@/components/PageSuspense";
import { QuizRunner } from "@/components/QuizRunner";

export const metadata: Metadata = { title: "Weekly quiz" };

async function WeeklyContent() {
  const user = await requireUser();
  const s = await practiceStatus(user.id, user.timezone);
  if (s.weekly.done)
    return (
      <p className="rounded-xl bg-pos-soft p-5 text-pos">
        You scored {s.weekly.done.score}/{s.weekly.done.total} this week. A new quiz opens on Monday.{" "}
        <Link href="/practice/flashcards" className="font-semibold underline">
          Review with flashcards
        </Link>
      </p>
    );
  const quiz = await buildWeekly(user.id);
  if (!quiz)
    return (
      <p className="rounded-xl border border-line bg-card p-5">
        The weekly quiz needs at least {WEEKLY_MIN_WORDS} words in your vault.{" "}
        <Link href="/learn" className="font-semibold underline">
          Unlock more words
        </Link>
      </p>
    );
  return <QuizRunner quiz={quiz} title="Weekly quiz" />;
}

export default function WeeklyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-3xl font-bold">Weekly quiz</h1>
      <PageSuspense>
        <WeeklyContent />
      </PageSuspense>
    </div>
  );
}
