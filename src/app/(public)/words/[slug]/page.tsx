import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAllWordSlugs, getRelatedWords, getWordBySlug } from "@/lib/words";
import { topicName } from "@/lib/topics";
import { definedTermJsonLd, siteUrl } from "@/lib/jsonld";
import { JsonLd } from "@/components/JsonLd";
import { SpeakButton } from "@/components/AudioButtons";

const REGISTER_LABEL = {
  SPOKEN: "Spoken",
  DISCUSSION: "Discussion",
  FORMAL: "Formal",
} as const;

export async function generateStaticParams() {
  const words = await getAllWordSlugs();
  return words.map((w) => ({ slug: w.slug }));
}

export async function generateMetadata(
  props: PageProps<"/words/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const w = await getWordBySlug(slug);
  if (!w) return {};
  const title = `${w.word}: meaning, collocations and synonyms for IELTS`;
  return {
    title,
    description: `${w.word} (${w.pos}): ${w.definition.replace(/\.?$/, ".")} ${w.seedCollocations.length ? `Collocations: ${w.seedCollocations.slice(0, 3).join(", ")}.` : `Synonyms: ${w.seedSynonyms.slice(0, 3).join(", ")}.`}`,
    alternates: { canonical: `/words/${w.slug}` },
    openGraph: { title, url: `/words/${w.slug}`, type: "article" },
  };
}

async function WordContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const w = await getWordBySlug(slug);
  if (!w) notFound();
  const related = await getRelatedWords(w.topicTag, w.slug);
  const family = Object.entries((w.wordFamily ?? {}) as Record<string, string>);
  return (
    <article>
      <JsonLd data={definedTermJsonLd(w, siteUrl())} />
      <nav aria-label="Breadcrumb" className="pt-6 text-sm text-ink-soft">
        <Link href="/topics" className="hover:text-ink">
          Topics
        </Link>{" "}
        /{" "}
        <Link href={`/topics/${w.topicTag}`} className="hover:text-ink">
          {topicName(w.topicTag)}
        </Link>
      </nav>
      <header className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-5xl font-bold tracking-tight">{w.word}</h1>
        <SpeakButton text={w.word} />
      </header>
      <p className="mt-2 text-ink-soft">
        {w.pos} · {REGISTER_LABEL[w.registerBadge]} register
      </p>
      <p className="prose-entry mt-5 max-w-[40rem] text-xl">{w.definition}</p>
      {w.example && (
        <blockquote className="prose-entry mt-5 max-w-[40rem] border-l-4 border-hl pl-4 text-ink-soft">
          {w.example}
        </blockquote>
      )}

      <div className="mt-10 grid gap-8 md:grid-cols-3">
        {w.seedCollocations.length > 0 && (
          <section>
            <h2 className="font-semibold">Collocations</h2>
            <ul className="prose-entry mt-2 space-y-1">
              {w.seedCollocations.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="font-semibold">Synonyms</h2>
          <ul className="prose-entry mt-2 space-y-1">
            {w.seedSynonyms.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
        {family.length > 0 && (
          <section>
            <h2 className="font-semibold">Word family</h2>
            <ul className="prose-entry mt-2 space-y-1">
              {family.map(([k, v]) => (
                <li key={k}>
                  {v}{" "}
                  <span className="font-sans text-sm text-ink-soft">({k})</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="mt-12 rounded-xl border-2 border-dashed border-ink/30 bg-card p-6">
        <p className="text-lg font-semibold">
          Reading a definition won&apos;t make you use “{w.word}” in your exam.
        </p>
        <p className="mt-1 text-ink-soft">
          Unlock it: sort it, pair it with a collocation and two synonyms, then
          write a sentence about your own life.
        </p>
        <Link
          href={`/learn/${w.slug}`}
          className="mt-4 inline-block rounded-lg bg-ink px-5 py-2.5 font-semibold text-white"
        >
          Unlock “{w.word}”
        </Link>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="font-semibold">More {topicName(w.topicTag)} words</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/words/${r.slug}`}
                  className="inline-block rounded-full border border-line bg-card px-3 py-1 hover:border-ink"
                >
                  {r.word}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export default function WordPage(props: PageProps<"/words/[slug]">) {
  return (
    <Suspense fallback={<p className="pt-6 text-ink-soft">Loading word…</p>}>
      <WordContent params={props.params} />
    </Suspense>
  );
}
