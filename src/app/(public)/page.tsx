import Link from "next/link";
import { TOPICS } from "@/lib/topics";

function DemoCard() {
  return (
    <figure
      aria-label="Example: unlocking the word cram"
      className="rounded-2xl border border-line bg-card p-6 shadow-[0_1px_0_#dde1ec,0_12px_32px_-18px_rgba(34,32,79,0.35)]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-3xl font-bold">
          <span className="hl hl-draw">cram</span>
        </p>
        <span className="text-sm text-ink-soft">verb · Education</span>
      </div>
      <p className="prose-entry mt-2 text-ink-soft">to study hard for a short time before an exam</p>
      <ol className="mt-6 space-y-4 text-[0.95rem]">
        <li className="flex gap-3">
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">1</span>
          <div>
            <p className="font-semibold">Sort it</p>
            <p className="text-ink-soft">
              Do you agree with cramming? <span className="rounded bg-neg-soft px-2 py-0.5 text-neg">I disagree</span>
            </p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">2</span>
          <div>
            <p className="font-semibold">Pair it</p>
            <p className="text-ink-soft">
              cram for an exam · <span className="italic">swot</span>, <span className="italic">revise</span>
            </p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">3</span>
          <div>
            <p className="font-semibold">Make it yours</p>
            <p className="prose-entry">“I used to cram for exams the night before, and I forgot everything a week later.”</p>
          </div>
        </li>
      </ol>
    </figure>
  );
}

export default function Home() {
  return (
    <>
      <section className="grid items-center gap-10 py-10 md:grid-cols-[1.1fr_1fr] md:py-16">
        <div>
          <h1 className="text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl">
            Learn IELTS vocabulary by using it, not by reading lists.
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg text-ink-soft">
            A word only goes into your vault after you sort it, pair it with a collocation and two synonyms, and write a
            sentence about your own life. That&apos;s what makes it come out naturally in Speaking Part 1, 2 and 3.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signin" className="rounded-lg bg-ink px-5 py-3 font-semibold text-white hover:bg-ink/90">
              Start learning free
            </Link>
            <Link href="/topics" className="rounded-lg border border-line bg-card px-5 py-3 font-semibold hover:border-ink">
              Browse words by topic
            </Link>
          </div>
        </div>
        <DemoCard />
      </section>

      <section className="py-10">
        <h2 className="text-2xl font-bold">After you unlock words, LexiVault turns them into practice</h2>
        <dl className="mt-6 grid gap-6 sm:grid-cols-2">
          {[
            ["Your vault", "Every learned word, grouped by topic and by whether you loved it or disliked it."],
            ["Mind maps and mind palaces", "AI builds a map or a memory palace from your own words and sentences."],
            ["Weekly quiz", "Fill-in-the-blank questions written from your own sentences, plus collocation and synonym checks."],
            ["24-hour rescue", "A quick daily quiz on yesterday's words, before you forget them."],
          ].map(([t, d]) => (
            <div key={t} className="border-l-4 border-hl pl-4">
              <dt className="font-semibold">{t}</dt>
              <dd className="mt-1 text-ink-soft">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="py-10">
        <h2 className="text-2xl font-bold">Speaking topics</h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((t) => (
            <li key={t.slug}>
              <Link
                href={`/topics/${t.slug}`}
                className="flex h-full gap-3 rounded-xl border border-line bg-card p-4 hover:border-ink"
              >
                <span aria-hidden className="text-2xl">
                  {t.emoji}
                </span>
                <span>
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block text-sm text-ink-soft">{t.blurb}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
