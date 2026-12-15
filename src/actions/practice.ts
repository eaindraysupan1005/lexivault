"use server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { touchStreak } from "@/lib/activity";
import { scoreQuiz } from "@/lib/quiz";
import { verifyQuiz, type SignedQuiz } from "@/lib/quiz-sign";
import { attemptFor, rescueKey, weeklyKey } from "@/lib/practice";

export type QuizResult = { ok: true; score: number; total: number; correct: boolean[] } | { ok: false; reason: string };

export async function submitQuiz(quiz: SignedQuiz, answers: string[]): Promise<QuizResult> {
  const user = await requireUser();
  if (!quiz || !Array.isArray(quiz.questions) || !verifyQuiz(user.id, quiz)) return { ok: false, reason: "This quiz has expired. Reload the page to get a new one." };
  const currentKey = quiz.type === "WEEKLY_MCQ" ? weeklyKey() : rescueKey(user.timezone);
  if (quiz.periodKey !== currentKey) return { ok: false, reason: "This quiz has expired. Reload the page to get a new one." };
  if (await attemptFor(user.id, quiz.type, quiz.periodKey)) return { ok: false, reason: "You've already completed this quiz." };

  const safeAnswers = quiz.questions.map((_, i) => (typeof answers[i] === "string" ? answers[i] : ""));
  const correct = quiz.questions.map((q, i) => safeAnswers[i] === q.answer);
  const score = scoreQuiz(quiz.questions, safeAnswers);
  await prisma.quizAttempt.create({
    data: {
      userId: user.id,
      quizType: quiz.type,
      periodKey: quiz.periodKey,
      score,
      totalQuestions: quiz.questions.length,
      details: quiz.questions.map((q, i) => ({ id: q.id, kind: q.kind, wordId: q.wordId, answer: q.answer, given: safeAnswers[i], correct: correct[i] })),
    },
  });
  await touchStreak(user.id);
  return { ok: true, score, total: quiz.questions.length, correct };
}
