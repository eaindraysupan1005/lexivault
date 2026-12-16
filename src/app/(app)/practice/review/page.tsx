import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { buildReview } from "@/lib/review";
import { PageSuspense } from "@/components/PageSuspense";
import { QuizRunner } from "@/components/QuizRunner";

export const metadata: Metadata = { title: "Review" };

async function ReviewContent() {
  const user = await requireUser();
  const quiz = await buildReview(user.id, user.timezone);
  if (!quiz)
    return (
      <p className="rounded-xl bg-pos-soft p-5 text-pos">
        Nothing to review today. Each word comes back just before you&apos;re likely to forget it.{" "}
        <Link href="/learn" className="font-semibold underline">
          Learn a new word
        </Link>
      </p>
    );
  return <QuizRunner quiz={quiz} title="Review" />;
}

export default function ReviewPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">Review</h1>
      <p className="mb-6 mt-2 text-ink-soft">
        One question per word that&apos;s due. Get it right and it comes back later (3 days, then a week, then longer); miss it and it
        comes back tomorrow.
      </p>
      <PageSuspense>
        <ReviewContent />
      </PageSuspense>
    </div>
  );
}
