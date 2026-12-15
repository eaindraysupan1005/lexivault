import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTopic, TOPICS } from "@/lib/topics";
import { getWordsByTopic } from "@/lib/words";
import { definedTermSetJsonLd, siteUrl } from "@/lib/jsonld";
import { JsonLd } from "@/components/JsonLd";

export function generateStaticParams() {
  return TOPICS.map((t) => ({ topic: t.slug }));
}

export async function generateMetadata(props: PageProps<"/topics/[topic]">): Promise<Metadata> {
  const { topic } = await props.params;
  const t = getTopic(topic);
  if (!t) return {};
  const title = `${t.name} vocabulary for IELTS Speaking`;
  return {
    title,
    description: `${t.blurb} Collocations, synonyms and example sentences for the ${t.name} topic.`,
    alternates: { canonical: `/topics/${t.slug}` },
    openGraph: { title, url: `/topics/${t.slug}` },
  };
}

async function TopicContent({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params;
  const t = getTopic(topic);
  if (!t) notFound();
  const words = await getWordsByTopic(t.slug);
  return (
    <>
      <JsonLd data={definedTermSetJsonLd(t, words, siteUrl())} />
      <nav aria-label="Breadcrumb" className="pt-6 text-sm text-ink-soft">
        <Link href="/topics" className="hover:text-ink">
          Topics
        </Link>{" "}
        / {t.name}
      </nav>
      <h1 className="mt-3 text-4xl font-bold tracking-tight">
        <span aria-hidden>{t.emoji} </span>
        {t.name} vocabulary for IELTS
      </h1>
      <p className="mt-3 max-w-[38rem] text-ink-soft">{t.blurb}</p>
      <ul className="mt-8 divide-y divide-line rounded-xl border border-line bg-card">
        {words.map((w) => (
          <li key={w.id}>
            <Link href={`/words/${w.slug}`} className="flex flex-col gap-1 px-5 py-4 hover:bg-paper sm:flex-row sm:items-baseline sm:gap-4">
              <span className="min-w-44 text-lg font-semibold">{w.word}</span>
              <span className="text-sm text-ink-soft sm:w-14">{w.pos}</span>
              <span className="prose-entry text-ink-soft">{w.definition}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-10 rounded-xl bg-ink p-6 text-white">
        <p className="text-lg font-semibold">Make these words yours</p>
        <p className="mt-1 text-white/80">Unlock each one with your own sentence and practise it in weekly quizzes.</p>
        <Link href="/signin" className="mt-4 inline-block rounded-lg bg-hl px-4 py-2 font-semibold text-ink">
          Start learning {t.name}
        </Link>
      </div>
    </>
  );
}

export default function TopicPage(props: PageProps<"/topics/[topic]">) {
  return (
    <Suspense fallback={<p className="pt-6 text-ink-soft">Loading topic…</p>}>
      <TopicContent params={props.params} />
    </Suspense>
  );
}
