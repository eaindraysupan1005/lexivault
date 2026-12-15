import { beforeAll, describe, expect, it } from "vitest";
import { signQuiz, verifyQuiz } from "@/lib/quiz-sign";
import type { QuizQuestion } from "@/lib/quiz";

const qs: QuizQuestion[] = [{ id: "q1", kind: "SYNONYM", wordId: "w1", prompt: "p", options: ["a", "b"], answer: "a" }];

describe("quiz signing", () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = "test-secret";
  });
  it("verifies an untouched quiz for the same user", () => {
    expect(verifyQuiz("u1", signQuiz("u1", "WEEKLY_MCQ", "2026-W51", qs))).toBe(true);
  });
  it("rejects a quiz whose answer was edited", () => {
    const s = signQuiz("u1", "WEEKLY_MCQ", "2026-W51", qs);
    expect(verifyQuiz("u1", { ...s, questions: [{ ...qs[0], answer: "b" }] })).toBe(false);
  });
  it("rejects another user's quiz, a changed period, and garbage signatures", () => {
    const s = signQuiz("u1", "WEEKLY_MCQ", "2026-W51", qs);
    expect(verifyQuiz("u2", s)).toBe(false);
    expect(verifyQuiz("u1", { ...s, periodKey: "2026-W52" })).toBe(false);
    expect(verifyQuiz("u1", { ...s, sig: "zz" })).toBe(false);
  });
});
