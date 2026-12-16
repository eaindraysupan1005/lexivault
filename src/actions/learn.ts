"use server";
import { refresh } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { touchStreak } from "@/lib/activity";
import { nextWordSlug } from "@/lib/learn-queue";
import { assertCanComplete } from "@/lib/progress";
import { firstReview } from "@/lib/srs";
import { checkGrammar } from "@/lib/grammar-check";
import type { GrammarReport } from "@/lib/grammar";
import { getPartnerLists } from "@/lib/partners-source";
import type { SortLabel } from "@/lib/topics";
import {
  checkCollocation,
  checkSentence,
  checkSynonym,
  normalize,
  sortLabelToSentiment,
  wordForms,
  type SentenceNudge,
} from "@/lib/validation";

const LABELS: SortLabel[] = ["LOVE_IT", "DISLIKE_IT", "AGREE", "DISAGREE", "NEUTRAL"];

export type ActionResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; reason: string; nudges?: SentenceNudge[]; grammar?: GrammarReport };

async function getWord(wordId: string) {
  const w = await prisma.word.findUnique({ where: { id: wordId } });
  if (!w) throw new Error("Word not found");
  return { ...w, family: (w.wordFamily ?? {}) as Record<string, string> };
}

export async function sortWord(wordId: string, label: SortLabel): Promise<ActionResult> {
  const user = await requireUser();
  if (!LABELS.includes(label)) return { ok: false, reason: "Choose one of the options." };
  await getWord(wordId);
  const existing = await prisma.userWordProgress.findUnique({ where: { userId_wordId: { userId: user.id, wordId } } });
  const data = { sortLabel: label, sentimentBucket: sortLabelToSentiment(label) };
  await prisma.userWordProgress.upsert({
    where: { userId_wordId: { userId: user.id, wordId } },
    create: { userId: user.id, wordId, status: "SORTED", ...data },
    // Re-sorting never downgrades a learned word.
    update: existing?.status === "LEARNED" ? data : { ...data, status: "SORTED" },
  });
  return { ok: true };
}

export type RecallInput = { collocation: string; synonyms: [string, string] };

export async function saveRecall(
  wordId: string,
  input: RecallInput,
): Promise<ActionResult<{ verified: { collocation: boolean; synonyms: [boolean, boolean] } }>> {
  const user = await requireUser();
  const w = await getWord(wordId);
  const progress = await prisma.userWordProgress.findUnique({ where: { userId_wordId: { userId: user.id, wordId } } });
  if (!progress || progress.status === "NEW") return { ok: false, reason: "Sort the word first." };

  const forms = wordForms(w.word, w.family);
  const col = checkCollocation(input.collocation, forms, w.seedCollocations, await getPartnerLists(w.word, w.pos));
  if (!col.ok) return { ok: false, reason: col.reason! };
  const [a, b] = input.synonyms.map((s) => s ?? "");
  const sa = checkSynonym(a, w.word, w.seedSynonyms);
  const sb = checkSynonym(b, w.word, w.seedSynonyms);
  if (!sa.ok) return { ok: false, reason: sa.reason! };
  if (!sb.ok) return { ok: false, reason: sb.reason! };
  if (normalize(a) === normalize(b)) return { ok: false, reason: "Enter two different synonyms." };

  await prisma.userWordProgress.update({
    where: { id: progress.id },
    data: { userCollocation: input.collocation.trim(), userSynonyms: [a.trim(), b.trim()] },
  });
  return { ok: true, verified: { collocation: col.verified, synonyms: [sa.verified, sb.verified] } };
}

export async function completeSentence(
  wordId: string,
  sentence: string,
  keepAnyway: boolean,
): Promise<ActionResult<{ streak: number; nextSlug: string | null; grammarChecked: boolean }>> {
  const user = await requireUser();
  const w = await getWord(wordId);
  const progress = await prisma.userWordProgress.findUnique({ where: { userId_wordId: { userId: user.id, wordId } } });
  try {
    assertCanComplete(progress, user.id);
  } catch (e) {
    return { ok: false, reason: (e as Error).message === "FORBIDDEN" ? "Not allowed." : "Finish steps 1 and 2 first." };
  }
  const check = checkSentence(sentence, wordForms(w.word, w.family), w.definition);
  if (!check.ok) return { ok: false, reason: check.reason! };
  // Grammar is checked before saving unless the learner chose to keep their sentence as it is.
  // An unavailable checker (not set up, limit reached, network error) never blocks saving.
  let grammarChecked = false;
  if (!keepAnyway) {
    const grammar = await checkGrammar(user.id, sentence.trim());
    grammarChecked = grammar.status === "checked";
    const report = grammar.status === "checked" && grammar.report.issues.length > 0 ? grammar.report : undefined;
    if (check.nudges.length > 0 || report) return { ok: false, reason: "", nudges: check.nudges, grammar: report };
  }

  const now = new Date();
  const wasLearned = progress!.status === "LEARNED";
  await prisma.userWordProgress.update({
    where: { id: progress!.id },
    data: {
      personalSentence: sentence.trim(),
      status: "LEARNED",
      ...(wasLearned ? {} : { learnedAt: now, ...firstReview(now) }),
    },
  });
  const streak = await touchStreak(user.id);
  const nextSlug = await nextWordSlug(user.id, w.topicTag);
  refresh();
  return { ok: true, streak, nextSlug, grammarChecked };
}
