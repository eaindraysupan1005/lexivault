"use client";
import { useMemo, useState } from "react";
import { RecordButton, SpeakButton } from "@/components/AudioButtons";

export type Card = {
  wordId: string;
  word: string;
  topic: string;
  clue: string;
  synonyms: string[];
  sentence: string;
};

export function Flashcards({ cards, userId }: { cards: Card[]; userId: string }) {
  const topics = useMemo(() => [...new Set(cards.map((c) => c.topic))], [cards]);
  const [topic, setTopic] = useState("");
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const deck = topic ? cards.filter((c) => c.topic === topic) : cards;
  const card = deck[Math.min(i, deck.length - 1)];

  function go(d: number) {
    setFlipped(false);
    setI((x) => (x + d + deck.length) % deck.length);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
        {["", ...topics].map((t) => (
          <button
            key={t || "all"}
            onClick={() => {
              setTopic(t);
              setI(0);
              setFlipped(false);
            }}
            aria-pressed={topic === t}
            className={`rounded-full border px-3 py-1 text-sm ${topic === t ? "border-ink bg-ink text-white" : "border-line bg-card hover:border-ink"}`}
          >
            {t || "All topics"}
          </button>
        ))}
      </div>

      {card && (
        <>
          <button
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? "Show the clue" : "Reveal the word"}
            className="mt-6 block min-h-64 w-full rounded-2xl border border-line bg-card p-8 text-left shadow-[0_12px_32px_-20px_rgba(34,32,79,0.4)]"
          >
            {!flipped ? (
              <>
                <span className="text-sm text-ink-soft">{card.topic} · clue</span>
                <span className="prose-entry mt-4 block text-2xl">{card.clue}</span>
                <span className="mt-8 block text-sm text-ink-soft">Say the word out loud, then tap to check.</span>
              </>
            ) : (
              <>
                <span className="block text-4xl font-bold">
                  <span className="hl hl-draw">{card.word}</span>
                </span>
                <span className="mt-2 block text-ink-soft">≈ {card.synonyms.join(", ")}</span>
                <span className="prose-entry mt-4 block border-l-4 border-hl pl-3 text-lg">{card.sentence}</span>
              </>
            )}
          </button>
          {flipped && (
            <div className="mt-3 flex flex-wrap gap-2">
              <SpeakButton text={card.sentence} label="Hear my sentence" />
              <RecordButton storageKey={`${userId}:${card.wordId}`} />
            </div>
          )}
          <div className="mt-5 flex items-center gap-3">
            <button onClick={() => go(-1)} className="rounded-lg border border-line px-4 py-2 font-semibold">
              Previous
            </button>
            <span className="text-sm text-ink-soft">
              {Math.min(i, deck.length - 1) + 1} / {deck.length}
            </span>
            <button onClick={() => go(1)} className="rounded-lg bg-ink px-4 py-2 font-semibold text-white">
              Next card
            </button>
          </div>
        </>
      )}
    </div>
  );
}
