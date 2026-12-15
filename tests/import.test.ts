import { describe, expect, it } from "vitest";
import { mapCsvRow } from "@/lib/import";
import { getTopic } from "@/lib/topics";

describe("mapCsvRow", () => {
  it("maps a full row", () => {
    expect(
      mapCsvRow({
        Word: "Sustainable",
        POS: "adj",
        Definition: "able to continue…",
        Topic: "Environment",
        Register: "Formal",
        Collocations: "sustainable development|sustainable energy",
        Synonyms: "viable|renewable",
        Family: "noun:sustainability;adverb:sustainably",
      }),
    ).toEqual({
      word: "sustainable",
      slug: "sustainable",
      pos: "adj",
      definition: "able to continue…",
      topicTag: "environment",
      registerBadge: "FORMAL",
      seedCollocations: ["sustainable development", "sustainable energy"],
      seedSynonyms: ["viable", "renewable"],
      wordFamily: { noun: "sustainability", adverb: "sustainably" },
    });
  });

  it("rejects rows without a word", () => {
    expect(mapCsvRow({ Word: "", Definition: "x" })).toBeNull();
  });

  it("defaults unknown registers to SPOKEN and accepts lowercase headers", () => {
    const r = mapCsvRow({ word: "chat", definition: "talk", topic: "Daily Life", register: "weird" });
    expect(r!.registerBadge).toBe("SPOKEN");
    expect(r!.topicTag).toBe("daily-life");
  });
});

describe("topics", () => {
  it("knows sort pairs", () => {
    expect(getTopic("food")!.sortPair).toBe("LIKE");
    expect(getTopic("environment")!.sortPair).toBe("AGREE");
    expect(getTopic("nope")).toBeUndefined();
  });
});
