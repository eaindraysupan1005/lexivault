import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { buildRescue, practiceStatus } from "@/lib/practice";
import { PageSuspense } from "@/components/PageSuspense";
import { QuizRunner } from "@/components/QuizRunner";

export const metadata: Metadata = { title: "24-hour rescue" };

async function RescueContent() {
  const user = await requireUser();
  const s = await practiceStatus(user.id, user.timezone);
  if (s.rescue.done) return <p className="rounded-xl bg-pos-soft p-5 text-pos">Rescue done for today. Come back tomorrow.</p>;
  const quiz = await buildRescue(user.id, user.timezone);
  if (!quiz || quiz.questions.length === 0)
    return (
      <p className="rounded-xl border border-line bg-card p-5">
        No words to rescue. You haven&apos;t unlocked anything in the last two days.{" "}
        <Link href="/learn" className="font-semibold underline">
          Learn a word
        </Link>
      </p>
    );
  return <QuizRunner quiz={quiz} title="24-hour rescue" />;
}

export default function RescuePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">24-hour rescue</h1>
      <p className="mb-6 mt-2 text-ink-soft">Recall words from the last two days before the forgetting curve takes them.</p>
      <PageSuspense>
        <RescueContent />
      </PageSuspense>
    </div>
  );
}
