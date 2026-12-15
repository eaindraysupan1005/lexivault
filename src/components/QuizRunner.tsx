"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { submitQuiz, type QuizResult } from "@/actions/practice";
import type { SignedQuiz } from "@/lib/quiz-sign";

const KIND_LABEL = { CLOZE: "Fill the gap", COLLOCATION: "Collocation", FAMILY: "Word family", SYNONYM: "Synonym" } as const;

export function QuizRunner({ quiz, title }: { quiz: SignedQuiz; title: string }) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [pending, start] = useTransition();
  const q = quiz.questions[i];
  const total = quiz.questions.length;
  const chosen = answers[i];

  function choose(opt: string) {
    if (chosen !== undefined) return;
    const next = [...answers];
    next[i] = opt;
    setAnswers(next);
  }

  function finish() {
    start(async () => setResult(await submitQuiz(quiz, answers)));
  }

  if (result) {
    if (!result.ok)
      return (
        <p role="alert" className="rounded-lg bg-neg-soft p-4 text-neg">
          {result.reason}
        </p>
      );
    const pct = Math.round((result.score / result.total) * 100);
    return (
      <div className="rounded-2xl border border-line bg-card p-6">
        <p className="text-sm text-ink-soft">{title}</p>
        <p className="mt-1 text-4xl font-bold">
          {result.score}/{result.total}
        </p>
        <p className="mt-1 text-ink-soft">{pct >= 80 ? "Excellent recall." : pct >= 50 ? "Good. Review the ones you missed below." : "Worth another look at these words in your vault."}</p>
        <ol className="mt-6 space-y-3">
          {quiz.questions.map((qq, k) => (
            <li key={qq.id} className={`rounded-lg border p-3 ${result.correct[k] ? "border-pos/40 bg-pos-soft" : "border-neg/40 bg-neg-soft"}`}>
              <p className="prose-entry">{qq.prompt}</p>
              <p className="mt-1 text-sm">
                {result.correct[k] ? "✓" : "✗"} Answer: <strong>{qq.answer}</strong>
                {!result.correct[k] && answers[k] && <> · you chose “{answers[k]}”</>}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex gap-3">
          <Link href="/practice" className="rounded-lg bg-ink px-4 py-2 font-semibold text-white">
            Back to practice
          </Link>
          <Link href="/vault" className="rounded-lg border border-line px-4 py-2 font-semibold">
            Open my vault
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <div className="flex items-center justify-between text-sm text-ink-soft">
        <span>{title}</span>
        <span>
          Question {i + 1} of {total}
        </span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-paper">
        <div className="h-1.5 rounded-full bg-ink" style={{ width: `${((i + (chosen !== undefined ? 1 : 0)) / total) * 100}%` }} />
      </div>
      <p className="mt-6 text-sm font-semibold text-ink-soft">{KIND_LABEL[q.kind]}</p>
      <p className={`mt-1 text-xl ${q.kind === "CLOZE" ? "prose-entry" : "font-semibold"}`}>{q.prompt}</p>
      <div className="mt-5 grid gap-2" role="group" aria-label="Options">
        {q.options.map((opt) => {
          const isChosen = chosen === opt;
          const show = chosen !== undefined;
          const state = show && opt === q.answer ? "border-pos bg-pos-soft" : isChosen ? "border-neg bg-neg-soft" : "border-line bg-paper hover:border-ink";
          return (
            <button key={opt} disabled={show} onClick={() => choose(opt)} className={`rounded-lg border-2 px-4 py-3 text-left font-medium ${state}`}>
              {opt}
              {show && opt === q.answer && <span className="sr-only"> (correct answer)</span>}
            </button>
          );
        })}
      </div>
      {chosen !== undefined && (
        <p role="status" className={`mt-3 font-semibold ${chosen === q.answer ? "text-pos" : "text-neg"}`}>
          {chosen === q.answer ? "Correct." : `Not quite. The answer is “${q.answer}”.`}
        </p>
      )}
      <div className="mt-6">
        {i < total - 1 ? (
          <button disabled={chosen === undefined} onClick={() => setI(i + 1)} className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white disabled:opacity-50">
            Next question
          </button>
        ) : (
          <button disabled={chosen === undefined || pending} onClick={finish} className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white disabled:opacity-50">
            {pending ? "Saving…" : "See my score"}
          </button>
        )}
      </div>
    </div>
  );
}
