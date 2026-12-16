import "server-only";
import { prisma } from "./db";
import { getLearnedPool } from "./pool";
import { buildQuiz, isoWeekKey } from "./quiz";
import { localDay } from "./streak";
import { dueCount } from "./review";
import { signQuiz, type QuizKind, type SignedQuiz } from "./quiz-sign";

export const WEEKLY_MIN_WORDS = 5;
export const WEEKLY_QUESTIONS = 10;
export const RESCUE_QUESTIONS = 5;
export const RESCUE_WINDOW_MS = 48 * 3600_000;

export function weeklyKey(now = new Date()) {
  return isoWeekKey(now);
}
export function rescueKey(tz: string, now = new Date()) {
  return localDay(now, tz);
}

export async function attemptFor(userId: string, quizType: QuizKind, periodKey: string) {
  return prisma.quizAttempt.findFirst({ where: { userId, quizType, periodKey }, orderBy: { completedAt: "desc" } });
}

export type PracticeStatus = {
  learnedCount: number;
  /** Learned words due for spaced-repetition review today. */
  dueCount: number;
  weekly: { key: string; eligible: boolean; done: { score: number; total: number } | null };
  rescue: { key: string; count: number; done: boolean };
};

export async function practiceStatus(userId: string, tz: string): Promise<PracticeStatus> {
  const wk = weeklyKey();
  const rk = rescueKey(tz);
  const since = new Date(Date.now() - RESCUE_WINDOW_MS);
  const [learnedCount, rescueCount, weekly, rescue, due] = await Promise.all([
    prisma.userWordProgress.count({ where: { userId, status: "LEARNED" } }),
    prisma.userWordProgress.count({ where: { userId, status: "LEARNED", learnedAt: { gte: since } } }),
    attemptFor(userId, "WEEKLY_MCQ", wk),
    attemptFor(userId, "RESCUE_24H", rk),
    dueCount(userId, tz),
  ]);
  return {
    learnedCount,
    dueCount: due,
    weekly: { key: wk, eligible: learnedCount >= WEEKLY_MIN_WORDS, done: weekly ? { score: weekly.score, total: weekly.totalQuestions } : null },
    rescue: { key: rk, count: rescueCount, done: Boolean(rescue) },
  };
}

export async function buildWeekly(userId: string): Promise<SignedQuiz | null> {
  const pool = await getLearnedPool(userId);
  if (pool.length < WEEKLY_MIN_WORDS) return null;
  return signQuiz(userId, "WEEKLY_MCQ", weeklyKey(), buildQuiz(pool, WEEKLY_QUESTIONS));
}

export async function buildRescue(userId: string, tz: string): Promise<SignedQuiz | null> {
  const recent = await getLearnedPool(userId, { learnedSince: new Date(Date.now() - RESCUE_WINDOW_MS) });
  if (recent.length === 0) return null;
  // Use the whole pool for distractors but only ask about recent words.
  const all = await getLearnedPool(userId);
  const recentIds = new Set(recent.map((r) => r.wordId));
  // Ask for enough questions that every word gets covered, then keep only the recent ones.
  const questions = buildQuiz([...recent, ...all.filter((a) => !recentIds.has(a.wordId))], Math.max(all.length, recent.length) * 4)
    .filter((q) => recentIds.has(q.wordId))
    .slice(0, RESCUE_QUESTIONS);
  return signQuiz(userId, "RESCUE_24H", rescueKey(tz), questions);
}
