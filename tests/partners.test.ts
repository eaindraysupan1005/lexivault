import { describe, expect, it } from "vitest";
import { buildPartnerLists, matchesPartners, partnerSuggestions, posKind } from "@/lib/partners";
import { checkCollocation, wordForms } from "@/lib/validation";

const w = (...words: string[]) => words.map((word) => ({ word }));

describe("posKind", () => {
  it("reads common part-of-speech labels", () => {
    expect(posKind("noun")).toBe("noun");
    expect(posKind("n")).toBe("noun");
    expect(posKind("adj")).toBe("adj");
    expect(posKind("adjective")).toBe("adj");
    expect(posKind("verb")).toBe("verb");
    expect(posKind("adverb")).toBe("other");
  });
});

describe("buildPartnerLists", () => {
  it("puts adjectives and predecessors before a noun, and drops function words", () => {
    const lists = buildPartnerLists("impact", "noun", {
      jjb: w("significant", "negative", "environmental"),
      bgb: w("the", "an", "significant", "lasting", "Impact", "two words"),
      bga: w("on", "of", "the", "assessment"),
    });
    expect(lists).toEqual({ before: ["significant", "negative", "environmental", "lasting"], after: ["on", "of", "assessment"] });
  });

  it("puts modified nouns after an adjective", () => {
    const lists = buildPartnerLists("nutritious", "adj", { jja: w("food", "meal"), bga: w("food", "and"), bgb: w("highly", "very") });
    expect(lists).toEqual({ before: ["highly"], after: ["food", "meal"] });
  });
});

describe("partnerSuggestions", () => {
  const lists = { before: ["significant", "negative", "positive"], after: ["on", "of", "assessment"] };

  it("lists seeds first, then corpus phrases, without duplicates", () => {
    expect(partnerSuggestions("impact", "noun", lists, ["have an impact on", "Significant impact"])).toEqual([
      "have an impact on",
      "Significant impact",
      "negative impact",
      "positive impact",
      "impact on",
      "impact of",
    ]);
  });

  it("builds word + partner phrases for verbs", () => {
    expect(partnerSuggestions("tackle", "verb", { before: ["effectively"], after: ["problems", "with"] }, [])).toEqual([
      "tackle problems",
      "tackle with",
      "effectively tackle",
    ]);
  });
});

describe("matchesPartners", () => {
  const forms = wordForms("impact", {});
  const lists = { before: ["significant", "make"], after: ["on"] };

  it("matches the word just before, skipping a/the/my", () => {
    expect(matchesPartners("a significant impact", forms, lists)).toBe(true);
    expect(matchesPartners("make an impact", forms, lists)).toBe(true);
  });

  it("matches the word just after", () => {
    expect(matchesPartners("the impact on", forms, lists)).toBe(true);
    expect(matchesPartners("impacts on health", forms, lists)).toBe(true);
  });

  it("doesn't match unusual pairings", () => {
    expect(matchesPartners("blue impact", forms, lists)).toBe(false);
    expect(matchesPartners("impact under", forms, lists)).toBe(false);
  });
});

describe("checkCollocation with corpus partners", () => {
  const forms = wordForms("impact", {});
  const partners = { before: ["significant"], after: ["on"] };

  it("says where a match came from", () => {
    expect(checkCollocation("big impact", forms, ["big impact"], partners)).toEqual({ ok: true, verified: true, source: "seed" });
    expect(checkCollocation("significant impact", forms, [], partners)).toEqual({ ok: true, verified: true, source: "corpus" });
    expect(checkCollocation("purple impact", forms, [], partners)).toEqual({ ok: true, verified: false });
  });

  it("works as before without corpus data", () => {
    expect(checkCollocation("significant impact", forms, [])).toEqual({ ok: true, verified: false });
  });
});
