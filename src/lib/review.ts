import "server-only";
import { prisma } from "./db";
import { getLearnedPool } from "./pool";
import { buildQuiz } from "./quiz";
import { signQuiz, type SignedQuiz } from "./quiz-sign";
import { isDue, scheduleReview, startOfNextLocalDay, verdictsByWord } from "./srs";

/** Most words asked in one review session; the rest wait for the next one. */
export const REVIEW_MAX = 15;
/** A review quiz must be submitted within this long after it was built. */
export const REVIEW_TTL_MS = 24 * 3600_000;

function dueWhere(userId: string, cutoff: Date) {
  return { userId, status: "LEARNED" as const, OR: [{ nextReviewAt: null }, { nextReviewAt: { lt: cutoff } }] };
}

/** How many learned words are due for review today (in the user's time zone). */
export async function dueCount(userId: string, tz: string, now = new Date()): Promise<number> {
  return prisma.userWordProgress.count({ where: dueWhere(userId, startOfNextLocalDay(now, tz)) });
}

/** One question per due word, most overdue first. The period key is the time it was built. */
export async function buildReview(userId: string, tz: string, now = new Date()): Promise<SignedQuiz | null> {
  const due = await prisma.userWordProgress.findMany({
    where: dueWhere(userId, startOfNextLocalDay(now, tz)),
    select: { wordId: true },
    orderBy: [{ nextReviewAt: { sort: "asc", nulls: "first" } }],
    take: REVIEW_MAX,
  });
  if (due.length === 0) return null;
  const dueIds = new Set(due.map((d) => d.wordId));
  // The whole vault supplies wrong options; only due words are asked about.
  const all = await getLearnedPool(userId);
  const ordered = [...all.filter((a) => dueIds.has(a.wordId)), ...all.filter((a) => !dueIds.has(a.wordId))];
  const asked = new Set<string>();
  const questions = buildQuiz(ordered, all.length * 4).filter((q) => {
    if (!dueIds.has(q.wordId) || asked.has(q.wordId)) return false;
    asked.add(q.wordId);
    return true;
  });
  if (questions.length === 0) return null;
  return signQuiz(userId, "REVIEW", now.toISOString(), questions);
}

/** A review quiz's period key is the ISO time it was built; it expires after REVIEW_TTL_MS. */
export function reviewKeyValid(periodKey: string, now = new Date()): boolean {
  const t = Date.parse(periodKey);
  return Number.isFinite(t) && t <= now.getTime() + 60_000 && now.getTime() - t < REVIEW_TTL_MS;
}

/**
 * Update each quizzed word's review schedule. A wrong answer in any quiz brings the word
 * back tomorrow; a right answer only moves the schedule on when the word was due, so an
 * extra weekly quiz can't push words weeks ahead.
 */
export async function applyReviewResults(
  userId: string,
  tz: string,
  results: { wordId: string; correct: boolean }[],
  now = new Date(),
): Promise<void> {
  const verdicts = verdictsByWord(results);
  if (verdicts.size === 0) return;
  const cutoff = startOfNextLocalDay(now, tz);
  const rows = await prisma.userWordProgress.findMany({
    where: { userId, status: "LEARNED", wordId: { in: [...verdicts.keys()] } },
    select: { id: true, wordId: true, easeFactor: true, intervalDays: true, nextReviewAt: true },
  });
  const updates = rows.flatMap((r) => {
    const correct = verdicts.get(r.wordId)!;
    if (correct && !isDue(r.nextReviewAt, cutoff)) return [];
    return [prisma.userWordProgress.update({ where: { id: r.id }, data: scheduleReview(r, correct, now) })];
  });
  if (updates.length) await prisma.$transaction(updates);
}
