import { describe, expect, it } from "vitest";
import { buildQuiz, isoWeekKey, type PoolItem } from "@/lib/quiz";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const words = ["habit", "consume", "nutritious", "cuisine", "portion", "craving", "organic", "bland", "savour", "processed"];
const pool10: PoolItem[] = words.map((w, i) => ({
  wordId: `w${i}`,
  word: w,
  pos: i % 2 ? "verb" : "noun",
  sentence: `I think my ${w} story number ${i} matters to me.`,
  collocation: `strong ${w}`,
  synonyms: [`${w}-syn-a`, `${w}-syn-b`],
  seedCollocations: [`deep ${w}`],
  wordFamily: { adjective: `${w}ful` },
}));

function checkQuestions(qs: ReturnType<typeof buildQuiz>) {
  for (const q of qs) {
    expect(q.options).toContain(q.answer);
    expect(new Set(q.options).size).toBe(q.options.length);
    expect(q.options.length).toBeGreaterThanOrEqual(2);
    expect(q.options.length).toBeLessThanOrEqual(4);
  }
}

describe("buildQuiz", () => {
  it("builds a varied 10-question quiz", () => {
    const qs = buildQuiz(pool10, 10, seeded(1));
    expect(qs).toHaveLength(10);
    checkQuestions(qs);
    expect(new Set(qs.map((q) => q.kind)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(qs.map((q) => q.id)).size).toBe(10);
  });

  it("blanks the target in cloze questions", () => {
    const qs = buildQuiz(pool10, 10, seeded(2));
    const cloze = qs.find((q) => q.kind === "CLOZE")!;
    expect(cloze.prompt).toContain("____");
    expect(cloze.prompt.toLowerCase()).not.toContain(` ${cloze.answer.toLowerCase()} `);
  });

  it("works with a single learned word", () => {
    const qs = buildQuiz(pool10.slice(0, 1), 5, seeded(1));
    expect(qs.length).toBeGreaterThan(0);
    checkQuestions(qs);
  });

  it("works with tiny pools and duplicate synonyms", () => {
    const dup = pool10.slice(0, 2).map((p) => ({ ...p, synonyms: ["same", "same2"] }));
    const qs = buildQuiz(dup, 5, seeded(3));
    checkQuestions(qs);
  });

  it("returns empty for empty pool", () => {
    expect(buildQuiz([], 5)).toEqual([]);
  });
});

describe("isoWeekKey", () => {
  it("computes ISO weeks", () => {
    expect(isoWeekKey(new Date("2026-12-15T12:00Z"))).toBe("2026-W51");
    expect(isoWeekKey(new Date("2027-01-01T12:00Z"))).toBe("2026-W53");
    expect(isoWeekKey(new Date("2026-01-01T12:00Z"))).toBe("2026-W01");
  });
});
