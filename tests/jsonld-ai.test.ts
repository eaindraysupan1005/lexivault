import { describe, expect, it } from "vitest";
import { definedTermJsonLd, definedTermSetJsonLd } from "@/lib/jsonld";
import { AiFormatError, cacheKey, parseMindMap, parsePalace } from "@/lib/ai-schema";

const word = {
  word: "sustainable",
  slug: "sustainable",
  pos: "adj",
  definition: "able to continue over time",
  topicTag: "environment",
};
const topic = { slug: "environment", name: "Environment", sortPair: "AGREE" as const, blurb: "b", emoji: "x" };

describe("jsonld", () => {
  it("builds DefinedTerm", () => {
    expect(definedTermJsonLd(word, "https://x.com")).toMatchObject({
      "@context": "https://schema.org",
      "@type": "DefinedTerm",
      name: "sustainable",
      description: "able to continue over time",
      url: "https://x.com/words/sustainable",
      inDefinedTermSet: "https://x.com/topics/environment",
    });
  });
  it("builds DefinedTermSet", () => {
    expect(definedTermSetJsonLd(topic, [word], "https://x.com")).toMatchObject({
      "@type": "DefinedTermSet",
      name: "Environment",
      hasDefinedTerm: [{ "@type": "DefinedTerm", name: "sustainable" }],
    });
  });
});

describe("ai schema", () => {
  it("cache keys ignore order but not type", () => {
    expect(cacheKey("MIND_MAP", ["b", "a"])).toBe(cacheKey("MIND_MAP", ["a", "b"]));
    expect(cacheKey("MIND_MAP", ["a"])).not.toBe(cacheKey("MIND_PALACE", ["a"]));
  });
  it("rejects palaces with unknown word ids", () => {
    expect(() =>
      parsePalace(
        { rooms: [{ name: "Kitchen", mood: "bright", description: "d", stations: [{ wordId: "zzz", object: "o", story: "s" }] }] },
        ["a"],
      ),
    ).toThrow(AiFormatError);
  });
  it("accepts valid palaces", () => {
    const p = parsePalace(
      { rooms: [{ name: "Kitchen", mood: "bright", description: "d", stations: [{ wordId: "a", object: "o", story: "s" }] }] },
      ["a"],
    );
    expect(p.rooms[0].stations[0].wordId).toBe("a");
  });
  it("rejects malformed mind maps", () => {
    expect(() => parseMindMap("not json")).toThrow(AiFormatError);
    expect(() => parseMindMap({ nodes: "x" })).toThrow(AiFormatError);
  });
  it("drops dangling edges", () => {
    expect(
      parseMindMap({ nodes: [{ id: "1", label: "x", kind: "word" }], edges: [{ source: "1", target: "9" }] }).edges,
    ).toEqual([]);
  });
});

describe("truncated AI output (review fix)", () => {
  it("treats a max_tokens stop as a format error", async () => {
    const { assertCompleteStop } = await import("@/lib/ai-schema");
    expect(() => assertCompleteStop("max_tokens")).toThrow(AiFormatError);
    expect(() => assertCompleteStop("tool_use")).not.toThrow();
  });
});
