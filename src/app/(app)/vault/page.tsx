import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getLearnedPool } from "@/lib/pool";
import { TOPICS, topicName } from "@/lib/topics";
import { PageSuspense } from "@/components/PageSuspense";
import { VaultCard } from "@/components/VaultCard";

export const metadata: Metadata = { title: "My vault" };

const SENTIMENTS = [
  { v: "", label: "All" },
  { v: "POSITIVE", label: "Loved / agreed" },
  { v: "NEGATIVE", label: "Disliked / disagreed" },
  { v: "NEUTRAL", label: "Neutral" },
];
const REGISTERS = [
  { v: "", label: "Any register" },
  { v: "SPOKEN", label: "Spoken" },
  { v: "DISCUSSION", label: "Discussion" },
  { v: "FORMAL", label: "Formal" },
];

type SP = { sentiment?: string; register?: string };

function FilterLink({ sp, k, v, label }: { sp: SP; k: keyof SP; v: string; label: string }) {
  const next = new URLSearchParams(Object.entries({ ...sp, [k]: v }).filter(([, x]) => x) as [string, string][]);
  const active = (sp[k] ?? "") === v;
  return (
    <Link
      href={`/vault${next.size ? `?${next}` : ""}`}
      aria-current={active ? "true" : undefined}
      className={`rounded-full border px-3 py-1 text-sm ${active ? "border-ink bg-ink text-white" : "border-line bg-card hover:border-ink"}`}
    >
      {label}
    </Link>
  );
}

async function VaultContent({ searchParams }: { searchParams: Promise<SP> }) {
  const raw = await searchParams;
  const sp: SP = {
    sentiment: SENTIMENTS.some((s) => s.v === raw.sentiment) ? raw.sentiment : undefined,
    register: REGISTERS.some((s) => s.v === raw.register) ? raw.register : undefined,
  };
  const user = await requireUser();
  const items = await getLearnedPool(user.id, sp);
  const byTopic = new Map<string, typeof items>();
  for (const it of items) byTopic.set(it.topicTag, [...(byTopic.get(it.topicTag) ?? []), it]);
  const order = [...TOPICS.map((t) => t.slug), ...[...byTopic.keys()].filter((k) => !TOPICS.some((t) => t.slug === k))];

  return (
    <>
      <h1 className="text-3xl font-bold">My vault</h1>
      <p className="mt-2 text-ink-soft">Every word you&apos;ve unlocked, in your own words. Edit anything at any time.</p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by feeling">
        {SENTIMENTS.map((s) => (
          <FilterLink key={s.v} sp={sp} k="sentiment" v={s.v} label={s.label} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filter by register">
        {REGISTERS.map((s) => (
          <FilterLink key={s.v} sp={sp} k="register" v={s.v} label={s.label} />
        ))}
      </div>

      {items.length === 0 ? (
        <div className="mt-10 rounded-xl border-2 border-dashed border-line p-8 text-center">
          <p className="font-semibold">{sp.sentiment || sp.register ? "No words match these filters." : "Your vault is empty."}</p>
          <p className="mt-1 text-ink-soft">Unlock your first word to start filling it.</p>
          <Link href="/learn" className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-white">
            Learn a word
          </Link>
        </div>
      ) : (
        order
          .filter((t) => byTopic.has(t))
          .map((t) => (
            <section key={t} className="mt-10">
              <h2 className="text-xl font-semibold">
                {topicName(t)} <span className="text-base font-normal text-ink-soft">({byTopic.get(t)!.length})</span>
              </h2>
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {byTopic.get(t)!.map((it) => (
                  <li key={it.wordId}>
                    <VaultCard
                      userId={user.id}
                      item={{
                        wordId: it.wordId,
                        word: it.word,
                        slug: it.slug,
                        pos: it.pos,
                        sentiment: it.sentiment,
                        registerBadge: it.registerBadge,
                        collocation: it.collocation,
                        synonyms: [it.synonyms[0] ?? "", it.synonyms[1] ?? ""],
                        sentence: it.sentence,
                        mnemonicNote: it.mnemonicNote ?? "",
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
      )}
    </>
  );
}

export default function VaultPage(props: PageProps<"/vault">) {
  return (
    <PageSuspense>
      <VaultContent searchParams={props.searchParams as Promise<SP>} />
    </PageSuspense>
  );
}
