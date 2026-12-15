import type { Metadata } from "next";
import Link from "next/link";
import { TOPICS } from "@/lib/topics";
import { getTopicCounts } from "@/lib/words";

export const metadata: Metadata = {
  title: "IELTS vocabulary by topic",
  description: "IELTS Speaking vocabulary grouped by topic, with collocations, synonyms and word families.",
  alternates: { canonical: "/topics" },
};

export default async function TopicsPage() {
  const counts = await getTopicCounts();
  return (
    <>
      <h1 className="pt-6 text-4xl font-bold tracking-tight">IELTS vocabulary by topic</h1>
      <p className="mt-3 max-w-[38rem] text-ink-soft">
        Pick a Speaking topic to see its words with collocations, synonyms and word families.
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {TOPICS.map((t) => (
          <li key={t.slug}>
            <Link href={`/topics/${t.slug}`} className="flex gap-4 rounded-xl border border-line bg-card p-5 hover:border-ink">
              <span aria-hidden className="text-3xl">
                {t.emoji}
              </span>
              <span>
                <span className="block text-lg font-semibold">{t.name}</span>
                <span className="block text-sm text-ink-soft">{counts[t.slug] ?? 0} words</span>
                <span className="mt-1 block text-ink-soft">{t.blurb}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
