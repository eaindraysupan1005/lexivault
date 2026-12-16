import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { QuizQuestion } from "./quiz";

export type QuizKind = "WEEKLY_MCQ" | "RESCUE_24H" | "REVIEW";

export type SignedQuiz = { questions: QuizQuestion[]; type: QuizKind; periodKey: string; sig: string };

function mac(userId: string, type: string, periodKey: string, questions: QuizQuestion[]): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(JSON.stringify([userId, type, periodKey, questions])).digest("hex");
}

/** Sign a generated quiz so answers can be scored server-side without trusting the client's copy. */
export function signQuiz(userId: string, type: SignedQuiz["type"], periodKey: string, questions: QuizQuestion[]): SignedQuiz {
  return { questions, type, periodKey, sig: mac(userId, type, periodKey, questions) };
}

export function verifyQuiz(userId: string, q: SignedQuiz): boolean {
  const expected = Buffer.from(mac(userId, q.type, q.periodKey, q.questions), "hex");
  const got = Buffer.from(String(q.sig), "hex");
  return expected.length === got.length && timingSafeEqual(expected, got);
}
