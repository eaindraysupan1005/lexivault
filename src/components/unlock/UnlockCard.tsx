"use client";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { completeSentence, saveRecall, sortWord } from "@/actions/learn";
import { askTutor } from "@/actions/tutor";
import type { SortLabel } from "@/lib/topics";
import { checkCollocation, checkSentence, checkSynonym, normalize, wordForms, type CollocationCheck, type SentenceNudge } from "@/lib/validation";
import { applyFix, segments, type GrammarReport } from "@/lib/grammar";
import type { WordPartners } from "@/lib/partners";
import { RecordButton, SpeakButton } from "@/components/AudioButtons";

type WordData = {
  id: string;
  word: string;
  slug: string;
  pos: string;
  definition: string;
  topicName: string;
  registerBadge: "SPOKEN" | "DISCUSSION" | "FORMAL";
  seedCollocations: string[];
  seedSynonyms: string[];
  wordFamily: Record<string, string>;
};

type Progress = {
  status: "NEW" | "SORTED" | "LEARNED";
  sortLabel: string | null;
  userCollocation: string | null;
  userSynonyms: string[];
  personalSentence: string | null;
} | null;

type Labels = { positive: SortLabel; negative: SortLabel; pos: string; neg: string };

type Props = {
  word: WordData;
  userId: string;
  labels: Labels;
  sortQuestion: string;
  chips: string[];
  partners: WordPartners;
  aiEnabled: boolean;
  progress: Progress;
};

const STEP_NAMES = ["Sort it", "Pair it", "Make it yours"];

type CompleteResult = { streak: number; nextSlug: string | null; grammarChecked: boolean };
const NUDGE_TEXT: Record<SentenceNudge, string> = {
  NO_PERSONAL: "This doesn't sound like it's about you. Sentences about your own life (with “I”, “my” or “we”) are much easier to remember and use in the exam.",
  LOOKS_LIKE_DEFINITION: "This is very close to the dictionary definition. Try describing a real moment from your life instead.",
};

function initialStep(p: Progress): number {
  if (!p || p.status === "NEW") return 0;
  if (p.status === "LEARNED") return 3;
  if (p.userCollocation && p.userSynonyms.length >= 2) return 2;
  return 1;
}

export function UnlockCard({ word, userId, labels, sortQuestion, chips, partners, aiEnabled, progress }: Props) {
  const [step, setStep] = useState(initialStep(progress));
  const [alreadyLearned] = useState(progress?.status === "LEARNED");
  const [result, setResult] = useState<CompleteResult | null>(null);
  const [collocation, setCollocation] = useState(progress?.userCollocation ?? "");
  const [sentence, setSentence] = useState(progress?.personalSentence ?? "");

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-baseline justify-between gap-3">
        <Link href="/learn" className="text-sm text-ink-soft hover:text-ink">
          ← All topics
        </Link>
        <span className="text-sm text-ink-soft">{word.topicName}</span>
      </div>

      <section className="mt-4 rounded-2xl border border-line bg-card p-6 sm:p-8">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-4xl font-bold tracking-tight">
            <span className={step === 3 ? "hl hl-draw" : ""}>{word.word}</span>
          </h1>
          <SpeakButton text={word.word} />
        </header>
        <p className="mt-1 text-sm text-ink-soft">{word.pos}</p>
        <p className="prose-entry mt-3 text-lg">{word.definition}</p>

        {step < 3 && (
          <ol className="mt-6 flex gap-2" aria-label="Progress">
            {STEP_NAMES.map((name, i) => (
              <li key={name} className="flex-1">
                <div className={`h-1.5 rounded-full ${i <= step ? "bg-ink" : "bg-line"}`} />
                <span className={`mt-1 block text-xs ${i === step ? "font-semibold text-ink" : "text-ink-soft"}`} aria-current={i === step ? "step" : undefined}>
                  {i + 1}. {name}
                </span>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-6">
          {step === 0 && <SortStep word={word} labels={labels} question={sortQuestion} current={progress?.sortLabel ?? null} onDone={() => setStep(1)} />}
          {step === 1 && (
            <RecallStep
              word={word}
              chips={chips}
              partners={partners}
              aiEnabled={aiEnabled}
              initial={{ collocation, synonyms: [progress?.userSynonyms[0] ?? "", progress?.userSynonyms[1] ?? ""] }}
              onDone={(c) => {
                setCollocation(c);
                setStep(2);
              }}
            />
          )}
          {step === 2 && (
            <SentenceStep
              word={word}
              collocation={collocation}
              aiEnabled={aiEnabled}
              initial={sentence}
              onBack={() => setStep(1)}
              onDone={(s, r) => {
                setSentence(s);
                setResult(r);
                setStep(3);
              }}
            />
          )}
          {step === 3 && (
            <Done word={word} userId={userId} sentence={sentence} result={result} alreadyLearned={alreadyLearned && !result} />
          )}
        </div>
      </section>
    </div>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 text-sm font-medium text-neg">
      {children}
    </p>
  );
}

function SortStep({ word, labels, question, current, onDone }: { word: WordData; labels: Labels; question: string; current: string | null; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const startX = useRef<number | null>(null);

  function choose(label: SortLabel) {
    setError("");
    start(async () => {
      const r = await sortWord(word.id, label);
      if (r.ok) onDone();
      else setError(r.reason);
    });
  }

  return (
    <div
      onPointerDown={(e) => (startX.current = e.clientX)}
      onPointerUp={(e) => {
        if (startX.current === null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > 80) choose(dx > 0 ? labels.positive : labels.negative);
      }}
      className="touch-pan-y"
    >
      <h2 className="text-xl font-semibold">{question}</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Your answer shapes your example sentences and where the word goes in your mind palace. On a phone, swipe right or left.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          disabled={pending}
          onClick={() => choose(labels.positive)}
          aria-pressed={current === labels.positive}
          className="rounded-xl border-2 border-pos bg-pos-soft px-4 py-4 text-left font-semibold text-pos hover:bg-pos hover:text-white disabled:opacity-60"
        >
          👍 {labels.pos}
        </button>
        <button
          disabled={pending}
          onClick={() => choose(labels.negative)}
          aria-pressed={current === labels.negative}
          className="rounded-xl border-2 border-neg bg-neg-soft px-4 py-4 text-left font-semibold text-neg hover:bg-neg hover:text-white disabled:opacity-60"
        >
          👎 {labels.neg}
        </button>
      </div>
      <button disabled={pending} onClick={() => choose("NEUTRAL")} className="mt-3 text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
        I feel neutral about it
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

type TutorState = { loading: boolean; text: string; ok?: boolean };

function TutorButton({ kind, word, input, enabled }: { kind: "COLLOCATION" | "SYNONYM" | "SENTENCE"; word: string; input: string; enabled: boolean }) {
  const [state, setState] = useState<TutorState>({ loading: false, text: "" });
  if (!enabled) return null;
  return (
    <span className="block">
      <button
        type="button"
        disabled={state.loading || !input.trim()}
        className="text-sm font-medium text-ink underline underline-offset-4 disabled:opacity-50"
        onClick={async () => {
          setState({ loading: true, text: "" });
          const r = await askTutor(kind, word, input);
          setState({ loading: false, text: r.feedback, ok: r.ok });
        }}
      >
        {state.loading ? "Asking the tutor…" : "Ask the AI tutor"}
      </button>
      {state.text && (
        <span role="status" className={`mt-1 block rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-pos-soft text-pos" : "bg-hl-soft text-ink"}`}>
          {state.text}
        </span>
      )}
    </span>
  );
}

function Badge({ verified }: { verified: boolean | null }) {
  if (verified === null) return null;
  return verified ? (
    <span className="text-xs font-semibold text-pos">✓ Matches a common usage</span>
  ) : (
    <span className="text-xs text-ink-soft">Not in our list. It may still be right; ask the tutor to check.</span>
  );
}

function PartnerBadge({ check }: { check: CollocationCheck | null }) {
  if (!check) return null;
  if (!check.ok) return <span className="text-xs text-neg">{check.reason}</span>;
  if (check.source === "corpus") return <span className="text-xs font-semibold text-pos">✓ A natural partner: people often use these words together</span>;
  if (check.verified) return <span className="text-xs font-semibold text-pos">✓ Matches a common usage</span>;
  return (
    <span className="text-xs text-ink-soft">
      We didn&apos;t find this pairing in common English. It may still be right; check the natural partners below or ask the tutor.
    </span>
  );
}

function RecallStep({
  word,
  chips,
  partners,
  aiEnabled,
  initial,
  onDone,
}: {
  word: WordData;
  chips: string[];
  partners: WordPartners;
  aiEnabled: boolean;
  initial: { collocation: string; synonyms: [string, string] };
  onDone: (collocation: string) => void;
}) {
  const forms = useMemo(() => wordForms(word.word, word.wordFamily), [word]);
  const [collocation, setCollocation] = useState(initial.collocation);
  const [syn, setSyn] = useState<[string, string]>(initial.synonyms);
  const [chipMode, setChipMode] = useState(false);
  const [showPartners, setShowPartners] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const colCheck = collocation.trim() ? checkCollocation(collocation, forms, word.seedCollocations, partners.lists) : null;
  const synChecks = syn.map((s) => (s.trim() ? checkSynonym(s, word.word, word.seedSynonyms) : null));

  function toggleChip(c: string) {
    setSyn((prev) => {
      const list = prev.filter(Boolean);
      if (list.some((x) => normalize(x) === normalize(c))) {
        const rest = list.filter((x) => normalize(x) !== normalize(c));
        return [rest[0] ?? "", rest[1] ?? ""];
      }
      if (list.length >= 2) return prev;
      const next = [...list, c];
      return [next[0] ?? "", next[1] ?? ""];
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await saveRecall(word.id, { collocation, synonyms: syn });
      if (r.ok) onDone(collocation);
      else setError(r.reason);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <label htmlFor="collocation" className="text-xl font-semibold">
          Write one natural word partner
        </label>
        <p className="mt-1 text-sm text-ink-soft">
          A verb or adjective before it, or a preposition after it. For example: <em>{word.seedCollocations[0]}</em>.
        </p>
        <input
          id="collocation"
          value={collocation}
          onChange={(e) => setCollocation(e.target.value)}
          autoComplete="off"
          className="mt-3 w-full rounded-lg border border-line bg-paper px-4 py-3"
          placeholder={`… ${word.word} …`}
        />
        <div className="mt-1 flex flex-col gap-1">
          <PartnerBadge check={colCheck} />
          {colCheck?.ok && !colCheck.verified && <TutorButton kind="COLLOCATION" word={word.word} input={collocation} enabled={aiEnabled} />}
        </div>
        {partners.suggestions.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              aria-expanded={showPartners || (colCheck?.ok === true && !colCheck.verified)}
              onClick={() => setShowPartners((v) => !v)}
              className="text-sm text-ink-soft underline underline-offset-4 hover:text-ink"
            >
              {showPartners ? "Hide natural partners" : "Need ideas? See natural partners"}
            </button>
            {(showPartners || (colCheck?.ok === true && !colCheck.verified)) && (
              <div className="mt-2">
                <p className="text-xs text-ink-soft">Words people often use with “{word.word}”. Tap one to use it, then make it your own.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {partners.suggestions.map((p) => {
                    const on = normalize(collocation) === normalize(p);
                    return (
                      <button
                        type="button"
                        key={p}
                        aria-pressed={on}
                        onClick={() => setCollocation(p)}
                        className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-paper hover:border-ink"}`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <fieldset>
        <legend className="text-xl font-semibold">Two synonyms</legend>
        <div className="mt-1 flex items-center justify-between gap-3 text-sm text-ink-soft">
          <span>Words with a similar meaning that you could use instead.</span>
          <button type="button" onClick={() => setChipMode((v) => !v)} className="shrink-0 underline underline-offset-4 hover:text-ink">
            {chipMode ? "Type them instead" : "Pick from options"}
          </button>
        </div>
        {chipMode ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => {
              const on = syn.some((x) => normalize(x) === normalize(c));
              return (
                <button
                  type="button"
                  key={c}
                  aria-pressed={on}
                  onClick={() => toggleChip(c)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-paper hover:border-ink"}`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i}>
                <label htmlFor={`syn${i}`} className="sr-only">
                  Synonym {i + 1}
                </label>
                <input
                  id={`syn${i}`}
                  value={syn[i]}
                  onChange={(e) => setSyn((p) => (i === 0 ? [e.target.value, p[1]] : [p[0], e.target.value]))}
                  autoComplete="off"
                  placeholder={`Synonym ${i + 1}`}
                  className="w-full rounded-lg border border-line bg-paper px-4 py-3"
                />
                <div className="mt-1 flex flex-col gap-1">
                  {synChecks[i] && !synChecks[i]!.ok ? (
                    <span className="text-xs text-neg">{synChecks[i]!.reason}</span>
                  ) : (
                    <Badge verified={synChecks[i] ? synChecks[i]!.verified : null} />
                  )}
                  {synChecks[i]?.ok && !synChecks[i]!.verified && <TutorButton kind="SYNONYM" word={word.word} input={syn[i]} enabled={aiEnabled} />}
                </div>
              </div>
            ))}
          </div>
        )}
        {chipMode && (
          <p className="mt-2 text-sm text-ink-soft">
            Chosen: {syn.filter(Boolean).join(", ") || "none yet"} ({syn.filter(Boolean).length}/2)
          </p>
        )}
      </fieldset>

      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className="rounded-lg bg-ink px-5 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Saving…" : "Save and continue"}
      </button>
    </form>
  );
}

function SentenceStep({
  word,
  collocation,
  aiEnabled,
  initial,
  onBack,
  onDone,
}: {
  word: WordData;
  collocation: string;
  aiEnabled: boolean;
  initial: string;
  onBack: () => void;
  onDone: (sentence: string, r: CompleteResult) => void;
}) {
  const forms = useMemo(() => wordForms(word.word, word.wordFamily), [word]);
  const [sentence, setSentence] = useState(initial);
  const [nudges, setNudges] = useState<SentenceNudge[]>([]);
  const [grammar, setGrammar] = useState<GrammarReport | null>(null);
  const [fixedCount, setFixedCount] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const live = sentence.trim() ? checkSentence(sentence, forms, word.definition) : null;

  function submit(keepAnyway: boolean) {
    setError("");
    start(async () => {
      const r = await completeSentence(word.id, sentence, keepAnyway);
      if (r.ok) onDone(sentence.trim(), { streak: r.streak, nextSlug: r.nextSlug, grammarChecked: r.grammarChecked });
      else if (r.nudges?.length || r.grammar?.issues.length) {
        setNudges(r.nudges ?? []);
        setGrammar(r.grammar?.issues.length ? r.grammar : null);
        setFixedCount(0);
      } else setError(r.reason);
    });
  }

  return (
    <div>
      <label htmlFor="sentence" className="text-xl font-semibold">
        Write one sentence about your own life
      </label>
      <p className="mt-1 text-sm text-ink-soft">
        Use “{word.word}”{collocation ? <> and try your collocation “{collocation}”</> : null}. Think of a real habit, memory or plan.
      </p>
      <textarea
        id="sentence"
        value={sentence}
        onChange={(e) => {
          setSentence(e.target.value);
          setNudges([]);
          setGrammar(null);
        }}
        rows={3}
        className="prose-entry mt-3 w-full rounded-lg border border-line bg-paper px-4 py-3 text-lg"
        placeholder={`I … ${word.word} …`}
      />
      {live && !live.ok && <p className="mt-1 text-xs text-neg">{live.reason}</p>}

      {grammar && grammar.issues.length > 0 && (
        <GrammarPanel
          report={grammar}
          onFix={(index, value) => {
            const next = applyFix(grammar, index, value);
            setSentence(next.text);
            setGrammar(next);
            setFixedCount((n) => n + 1);
          }}
        />
      )}
      {grammar && grammar.issues.length === 0 && fixedCount > 0 && nudges.length === 0 && (
        <p role="status" className="mt-4 rounded-lg bg-pos-soft px-4 py-3 text-sm text-pos">
          All fixed. Press “Add to my vault” to save it.
        </p>
      )}

      {(nudges.length > 0 || (grammar && grammar.issues.length > 0)) && (
        <div role="status" className="mt-4 rounded-lg bg-hl-soft p-4">
          {nudges.map((n) => (
            <p key={n} className="text-sm">
              {NUDGE_TEXT[n]}
            </p>
          ))}
          {grammar && grammar.issues.length > 0 && nudges.length === 0 && (
            <p className="text-sm">Fix the mistakes above, or keep your sentence if you&apos;re sure it&apos;s right.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-3">
            <button onClick={() => document.getElementById("sentence")?.focus()} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
              Edit my sentence
            </button>
            <button disabled={pending} onClick={() => submit(true)} className="rounded-lg border border-ink px-4 py-2 text-sm font-semibold">
              Keep it anyway
            </button>
          </div>
        </div>
      )}

      <div className="mt-3">
        <TutorButton kind="SENTENCE" word={word.word} input={sentence} enabled={aiEnabled && !!live?.ok} />
      </div>

      <ErrorText>{error}</ErrorText>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button disabled={pending || !live?.ok} onClick={() => submit(false)} className="rounded-lg bg-ink px-5 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Saving…" : "Add to my vault"}
        </button>
        <button onClick={onBack} className="text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
          Back to step 2
        </button>
      </div>
    </div>
  );
}

function Done({
  word,
  userId,
  sentence,
  result,
  alreadyLearned,
}: {
  word: WordData;
  userId: string;
  sentence: string;
  result: CompleteResult | null;
  alreadyLearned: boolean;
}) {
  return (
    <div>
      <p className="text-xl font-semibold">{alreadyLearned ? "This word is already in your vault." : "Unlocked. It's in your vault now."}</p>
      {result && <p className="mt-1 text-ink-soft">🔥 {result.streak}-day streak</p>}
      {sentence && <blockquote className="prose-entry mt-4 border-l-4 border-hl pl-4 text-lg">{sentence}</blockquote>}
      {result?.grammarChecked && <p className="mt-2 text-sm font-medium text-pos">✓ Grammar checked: no mistakes found</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <SpeakButton text={sentence} label="Hear my sentence" />
        <RecordButton storageKey={`${userId}:${word.id}`} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        {result?.nextSlug && (
          <Link href={`/learn/${result.nextSlug}`} className="rounded-lg bg-ink px-5 py-3 font-semibold text-white">
            Next word
          </Link>
        )}
        <Link href="/vault" className="rounded-lg border border-line px-5 py-3 font-semibold hover:border-ink">
          Open my vault
        </Link>
      </div>
    </div>
  );
}

const KIND_LABEL = { grammar: "Grammar", spelling: "Spelling", punctuation: "Punctuation" } as const;

function GrammarPanel({ report, onFix }: { report: GrammarReport; onFix: (index: number, value: string) => void }) {
  const n = report.issues.length;
  return (
    <div role="status" className="mt-4 rounded-lg border border-neg/40 bg-neg-soft/40 p-4">
      <p className="text-sm font-semibold">
        {n === 1 ? "We found 1 thing to fix" : `We found ${n} things to fix`}
      </p>
      <p className="prose-entry mt-2 text-lg">
        {segments(report).map((seg, i) =>
          seg.issue === null ? (
            <span key={i}>{seg.text}</span>
          ) : (
            <mark key={i} className="rounded bg-transparent text-neg underline decoration-neg decoration-wavy underline-offset-4">
              {seg.text}
            </mark>
          ),
        )}
      </p>
      <ul className="mt-3 space-y-3">
        {report.issues.map((issue, i) => {
          const wrong = report.text.slice(issue.offset, issue.offset + issue.length);
          return (
            <li key={`${issue.offset}-${i}`} className="text-sm">
              <span className="font-semibold">{KIND_LABEL[issue.kind]}:</span> {issue.message}
              {issue.replacements.length > 0 && (
                <span className="mt-1.5 flex flex-wrap gap-2">
                  {issue.replacements.map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => onFix(i, r)}
                      className="rounded-full border border-ink bg-paper px-3 py-1 text-sm hover:bg-ink hover:text-white"
                    >
                      Change “{wrong}” to “{r}”
                    </button>
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
