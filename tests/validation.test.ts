import { describe, expect, it } from "vitest";
import {
  checkCollocation,
  checkSentence,
  checkSynonym,
  normalize,
  sortLabelToSentiment,
  wordForms,
} from "@/lib/validation";

describe("sortLabelToSentiment", () => {
  it("maps labels", () => {
    expect(sortLabelToSentiment("AGREE")).toBe("POSITIVE");
    expect(sortLabelToSentiment("LOVE_IT")).toBe("POSITIVE");
    expect(sortLabelToSentiment("DISLIKE_IT")).toBe("NEGATIVE");
    expect(sortLabelToSentiment("DISAGREE")).toBe("NEGATIVE");
    expect(sortLabelToSentiment("NEUTRAL")).toBe("NEUTRAL");
  });
});

describe("normalize", () => {
  it("cleans messy input", () => {
    expect(normalize("  Eco’s   Friendly ")).toBe("eco's friendly");
  });
});

describe("checkSynonym", () => {
  it("verifies fuzzy seed matches", () => {
    expect(checkSynonym("Renewabel", "sustainable", ["renewable"])).toEqual({ ok: true, verified: true });
    expect(checkSynonym("  RENEWABLE ", "sustainable", ["renewable"])).toEqual({ ok: true, verified: true });
  });
  it("soft-accepts unknown synonyms", () => {
    expect(checkSynonym("durable", "sustainable", ["renewable"])).toEqual({ ok: true, verified: false });
  });
  it("rejects the word itself and blanks", () => {
    expect(checkSynonym("sustainable", "sustainable", []).ok).toBe(false);
    expect(checkSynonym("  ", "x", []).ok).toBe(false);
  });
});

describe("wordForms", () => {
  it("includes inflections and family", () => {
    const f = wordForms("consume", { noun: "consumption" });
    expect(f).toEqual(expect.arrayContaining(["consume", "consumed", "consuming", "consumes", "consumption"]));
    expect(wordForms("habit", {})).toEqual(expect.arrayContaining(["habits"]));
    expect(wordForms("study", {})).toEqual(expect.arrayContaining(["studying", "studies", "studied"]));
  });
});

describe("checkCollocation", () => {
  it("verifies seed matches regardless of case", () => {
    expect(checkCollocation("Sustainable Development", ["sustainable"], ["sustainable development"])).toEqual({
      ok: true,
      verified: true,
      source: "seed",
    });
  });
  it("needs a partner word and the target", () => {
    expect(checkCollocation("sustainable", ["sustainable"], []).ok).toBe(false);
    expect(checkCollocation("green energy", ["sustainable"], []).ok).toBe(false);
  });
  it("soft-accepts unknown partners", () => {
    expect(checkCollocation("highly sustainable", ["sustainable"], [])).toEqual({ ok: true, verified: false });
  });
});

describe("checkSentence", () => {
  const f = wordForms("consume", { noun: "consumption" });
  it("accepts personal sentences with inflected forms", () => {
    expect(checkSentence("I consumed too much sugar last year.", f, "to eat or drink")).toEqual({ ok: true, nudges: [] });
  });
  it("nudges impersonal sentences", () => {
    expect(checkSentence("People consume food.", f, "to eat or drink").nudges).toContain("NO_PERSONAL");
  });
  it("hard-fails without the target word", () => {
    expect(checkSentence("My plan is to eat.", f, "to eat").ok).toBe(false);
  });
  it("nudges definition copies", () => {
    expect(
      checkSentence("I consume to eat or drink something", f, "to consume: to eat or drink something").nudges,
    ).toContain("LOOKS_LIKE_DEFINITION");
  });
});

describe("input length caps (review fix)", () => {
  it("rejects oversized inputs", () => {
    expect(checkSynonym("a".repeat(61), "x", []).ok).toBe(false);
    expect(checkCollocation("sustainable " + "b".repeat(120), ["sustainable"], []).ok).toBe(false);
    const forms = wordForms("consume", {});
    expect(checkSentence("I consume " + "food ".repeat(90), forms, "eat").ok).toBe(false);
  });
});
