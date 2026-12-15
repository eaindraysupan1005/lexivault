"use client";
import { useState, useTransition } from "react";
import { updateLearned } from "@/actions/vault";
import { RecordButton, SpeakButton } from "@/components/AudioButtons";

type Item = {
  wordId: string;
  word: string;
  slug: string;
  pos: string;
  sentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL" | null;
  registerBadge: "SPOKEN" | "DISCUSSION" | "FORMAL";
  collocation: string;
  synonyms: [string, string];
  sentence: string;
  mnemonicNote: string;
};

const FEELING = {
  POSITIVE: { label: "Loved", cls: "bg-pos-soft text-pos" },
  NEGATIVE: { label: "Disliked", cls: "bg-neg-soft text-neg" },
  NEUTRAL: { label: "Neutral", cls: "bg-paper text-calm" },
};

const input = "w-full rounded-lg border border-line bg-paper px-3 py-2";

export function VaultCard({ item, userId }: { item: Item; userId: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item);
  const [msg, setMsg] = useState<{ tone: "error" | "note"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const feeling = item.sentiment ? FEELING[item.sentiment] : null;

  function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const r = await updateLearned(item.wordId, {
        collocation: draft.collocation,
        synonyms: draft.synonyms,
        sentence: draft.sentence,
        mnemonicNote: draft.mnemonicNote,
      });
      if (!r.ok) setMsg({ tone: "error", text: r.reason ?? "Couldn't save." });
      else {
        setEditing(false);
        if (r.nudges?.length) setMsg({ tone: "note", text: "Saved. Tip: sentences about your own life are easier to recall." });
      }
    });
  }

  return (
    <article className="h-full rounded-xl border border-line bg-card p-5">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-xl font-bold">
          <span className="hl">{item.word}</span>
        </h3>
        <span className="text-sm text-ink-soft">{item.pos}</span>
        {feeling && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${feeling.cls}`}>{feeling.label}</span>}
        <span className="rounded-full bg-paper px-2 py-0.5 text-xs text-ink-soft">{item.registerBadge.toLowerCase()}</span>
        {!editing && (
          <button onClick={() => setEditing(true)} className="ml-auto text-sm font-medium underline underline-offset-4">
            Edit
          </button>
        )}
      </header>

      {!editing ? (
        <>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="text-ink-soft">Collocation</dt>
              <dd className="font-medium">{item.collocation}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-ink-soft">Synonyms</dt>
              <dd className="font-medium">{item.synonyms.filter(Boolean).join(", ")}</dd>
            </div>
          </dl>
          <blockquote className="prose-entry mt-3 border-l-4 border-hl pl-3">{item.sentence}</blockquote>
          {item.mnemonicNote && <p className="mt-2 text-sm text-ink-soft">💡 {item.mnemonicNote}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <SpeakButton text={item.sentence} label="Hear it" />
            <RecordButton storageKey={`${userId}:${item.wordId}`} />
          </div>
        </>
      ) : (
        <form onSubmit={save} className="mt-3 space-y-3 text-sm">
          <label className="block">
            <span className="text-ink-soft">Collocation</span>
            <input className={input} value={draft.collocation} onChange={(e) => setDraft({ ...draft, collocation: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[0, 1].map((i) => (
              <label key={i} className="block">
                <span className="text-ink-soft">Synonym {i + 1}</span>
                <input
                  className={input}
                  value={draft.synonyms[i]}
                  onChange={(e) =>
                    setDraft({ ...draft, synonyms: i === 0 ? [e.target.value, draft.synonyms[1]] : [draft.synonyms[0], e.target.value] })
                  }
                />
              </label>
            ))}
          </div>
          <label className="block">
            <span className="text-ink-soft">My sentence</span>
            <textarea rows={3} className={`${input} prose-entry`} value={draft.sentence} onChange={(e) => setDraft({ ...draft, sentence: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-ink-soft">Memory note (optional)</span>
            <input
              className={input}
              maxLength={280}
              placeholder="A trick that helps you remember it"
              value={draft.mnemonicNote}
              onChange={(e) => setDraft({ ...draft, mnemonicNote: e.target.value })}
            />
          </label>
          <div className="flex gap-3">
            <button disabled={pending} className="rounded-lg bg-ink px-4 py-2 font-semibold text-white disabled:opacity-60">
              {pending ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(item);
                setEditing(false);
                setMsg(null);
              }}
              className="rounded-lg border border-line px-4 py-2"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {msg && (
        <p role={msg.tone === "error" ? "alert" : "status"} className={`mt-2 text-sm ${msg.tone === "error" ? "text-neg" : "text-ink-soft"}`}>
          {msg.text}
        </p>
      )}
    </article>
  );
}
