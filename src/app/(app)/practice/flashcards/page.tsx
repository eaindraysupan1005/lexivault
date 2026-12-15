import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getLearnedPool } from "@/lib/pool";
import { topicName } from "@/lib/topics";
import { wordForms } from "@/lib/validation";
import { PageSuspense } from "@/components/PageSuspense";
import { Flashcards, type Card } from "@/components/Flashcards";

export const metadata: Metadata = { title: "Flashcards" };

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function blank(text: string, forms: string[]): string {
  let out = text;
  for (const f of [...forms].sort((a, b) => b.length - a.length)) {
    out = out.replace(new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")}\\b`, "gi"), "____");
  }
  return out;
}

async function FlashcardsContent() {
  const user = await requireUser();
  const pool = await getLearnedPool(user.id);
  if (pool.length === 0)
    return (
      <p className="rounded-xl border border-line bg-card p-5">
        No cards yet.{" "}
        <Link href="/learn" className="font-semibold underline">
          Unlock your first word
        </Link>
      </p>
    );
  const cards: Card[] = pool.map((p) => {
    const forms = wordForms(p.word, p.wordFamily);
    return {
      wordId: p.wordId,
      word: p.word,
      topic: topicName(p.topicTag),
      clue: p.mnemonicNote || `${blank(p.collocation, forms)}  (${p.pos})`,
      synonyms: p.synonyms,
      sentence: p.sentence,
    };
  });
  return <Flashcards cards={shuffle(cards)} userId={user.id} />;
}

export default function FlashcardsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-3xl font-bold">Flashcards</h1>
      <PageSuspense>
        <FlashcardsContent />
      </PageSuspense>
    </div>
  );
}
