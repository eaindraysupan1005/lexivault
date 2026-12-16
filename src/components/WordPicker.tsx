"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createArtifact, type CreateResult } from "@/actions/studio";

type W = { wordId: string; word: string; topic: string; topicName: string; sentiment: string | null };

const MIN = 5;
const MAX = 20;

const ERRORS: Record<string, string> = {
  SITE_LIMIT: "The AI tools have reached today's limit for the whole site. They reset at midnight UTC. Saved maps and palaces are still available below.",
  LIMIT: "You've used today's 10 AI generations. They reset at midnight UTC. Saved maps and palaces are still available below.",
  FORMAT: "The AI returned something we couldn't use. Nothing was saved and it didn't count towards your limit. Try again.",
  SIZE: `Pick between ${MIN} and ${MAX} words from your vault.`,
  NOT_CONFIGURED: "AI generation isn't set up on this site yet.",
  BUSY: "The AI service is at its limit right now. Please try again later. Nothing was saved and it didn't count towards your limit.",
  FAILED: "Generation failed. Try again in a moment.",
};

export function WordPicker({ words }: { words: W[] }) {
  const router = useRouter();
  const topics = [...new Map(words.map((w) => [w.topic, w.topicName])).entries()];
  const [selected, setSelected] = useState<string[]>([]);
  const [topic, setTopic] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);

  function pickTopic(t: string) {
    setTopic(t);
    setSelected(words.filter((w) => w.topic === t).slice(0, MAX).map((w) => w.wordId));
  }
  function toggle(id: string) {
    setTopic(null);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX ? s : [...s, id]));
  }
  function make(type: "MIND_MAP" | "MIND_PALACE") {
    setError("");
    setBusy(type);
    start(async () => {
      const r: CreateResult = await createArtifact(type, selected, false, topic);
      setBusy(null);
      if ("id" in r) router.push(`/studio/${r.id}`);
      else setError(ERRORS[r.error]);
    });
  }
  const ok = selected.length >= MIN && selected.length <= MAX;

  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <h2 className="text-lg font-semibold">1. Choose words</h2>
      <p className="mt-1 text-sm text-ink-soft">Pick a whole topic or tap {MIN}–{MAX} words.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {topics.map(([t, name]) => (
          <button
            key={t}
            onClick={() => pickTopic(t)}
            aria-pressed={topic === t}
            className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${topic === t ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
          >
            All {name} ({words.filter((w) => w.topic === t).length})
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {words.map((w) => {
          const on = selected.includes(w.wordId);
          return (
            <button
              key={w.wordId}
              onClick={() => toggle(w.wordId)}
              aria-pressed={on}
              className={`rounded-full border px-3 py-1 text-sm ${on ? "border-ink bg-hl text-ink" : "border-line bg-paper hover:border-ink"}`}
            >
              {w.word}
            </button>
          );
        })}
      </div>
      <p className={`mt-3 text-sm ${ok ? "text-ink-soft" : "text-neg"}`}>
        {selected.length} selected {selected.length < MIN ? `(pick ${MIN - selected.length} more)` : ""}
      </p>

      <h2 className="mt-6 text-lg font-semibold">2. Build</h2>
      <div className="mt-3 flex flex-wrap gap-3">
        <button disabled={!ok || pending} onClick={() => make("MIND_MAP")} className="rounded-lg bg-ink px-5 py-3 font-semibold text-white disabled:opacity-50">
          {busy === "MIND_MAP" ? "Building your map…" : "🗺 Build a mind map"}
        </button>
        <button disabled={!ok || pending} onClick={() => make("MIND_PALACE")} className="rounded-lg border-2 border-ink px-5 py-3 font-semibold disabled:opacity-50">
          {busy === "MIND_PALACE" ? "Building your palace…" : "🏛 Build a mind palace"}
        </button>
      </div>
      {pending && <p className="mt-3 text-sm text-ink-soft">This usually takes 10–30 seconds.</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-neg">
          {error}
        </p>
      )}
    </div>
  );
}
