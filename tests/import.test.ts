import { describe, expect, it } from "vitest";
import { learnRank, mapCsvRow, mergeWord } from "@/lib/import";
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

describe("Kaggle TOEFL format", () => {
  const row = {
    word: "Deficit",
    pos: "noun",
    difficulty: "5",
    theme: "Economics",
    synonyms: "shortfall, shortage",
    definition_en: "The amount by which a sum of money falls short.",
    example_sentence: "The budget deficit must be financed by borrowing.",
  };

  it("maps its column names, splits comma lists and keeps the example", () => {
    const r = mapCsvRow(row)!;
    expect(r.word).toBe("deficit");
    expect(r.definition).toBe("The amount by which a sum of money falls short.");
    expect(r.seedSynonyms).toEqual(["shortfall", "shortage"]);
    expect(r.example).toBe("The budget deficit must be financed by borrowing.");
  });

  it("groups academic themes into site topics", () => {
    expect(mapCsvRow(row)!.topicTag).toBe("work");
    expect(mapCsvRow({ ...row, theme: "Sociology" })!.topicTag).toBe("society");
    expect(mapCsvRow({ ...row, theme: "Biology" })!.topicTag).toBe("science");
    expect(mapCsvRow({ ...row, theme: "Law/Political Science" })!.topicTag).toBe("government");
  });

  it("maps every theme in the dataset to a real topic", () => {
    for (const theme of DATASET_THEMES) {
      const slug = mapCsvRow({ ...row, theme })!.topicTag;
      expect(getTopic(slug), `${theme} -> ${slug}`).toBeDefined();
    }
  });

  it("derives register from difficulty and normalizes part of speech", () => {
    expect(mapCsvRow(row)!.registerBadge).toBe("FORMAL");
    expect(mapCsvRow({ ...row, difficulty: "3" })!.registerBadge).toBe("DISCUSSION");
    expect(mapCsvRow({ ...row, pos: "adjective" })!.pos).toBe("adj");
    expect(mapCsvRow({ ...row, pos: "verb, noun" })!.pos).toBe("verb/noun");
  });
});

describe("mergeWord", () => {
  const curated = {
    word: "sustainable",
    slug: "sustainable",
    pos: "adj",
    definition: "able to continue for a long time",
    topicTag: "environment",
    registerBadge: "FORMAL" as const,
    seedCollocations: ["sustainable development"],
    seedSynonyms: ["viable"],
    wordFamily: { noun: "sustainability" },
  };
  const incoming = {
    ...curated,
    pos: "adjective",
    definition: "Capable of being maintained.",
    topicTag: "science",
    registerBadge: "DISCUSSION" as const,
    seedCollocations: [],
    seedSynonyms: ["viable", "renewable"],
    wordFamily: {},
    example: "Sustainable farming protects soil.",
  };

  it("keeps curated fields, adds the example and unions synonyms", () => {
    const m = mergeWord(curated, incoming);
    expect(m.definition).toBe(curated.definition);
    expect(m.topicTag).toBe("environment");
    expect(m.registerBadge).toBe("FORMAL");
    expect(m.seedCollocations).toEqual(["sustainable development"]);
    expect(m.wordFamily).toEqual({ noun: "sustainability" });
    expect(m.seedSynonyms).toEqual(["viable", "renewable"]);
    expect(m.example).toBe("Sustainable farming protects soil.");
  });

  it("returns the incoming word unchanged when nothing exists yet", () => {
    expect(mergeWord(null, incoming)).toEqual(incoming);
  });
});

const DATASET_THEMES = ["Sociology","Biology","History","Political Science","Psychology","Economics","Physics","Law","Philosophy","Environmental Science","Chemistry","Engineering","Geology","Computer Science","Art History","Linguistics","Archaeology","Astronomy","Education","Medicine","Geography","Technology","Statistics","Business","Research Methodology","Urban Planning","Criminology","Literature","Mathematics","Meteorology","Business Administration","Ecology","Agriculture","Communication Studies","Anthropology","Logic","Scientific Research","Health Sciences","Rhetoric","Public Health","Management","Religious Studies","Academia","Project Management","Materials Science","Oceanography","Agricultural Science","Military Science","Philosophy of Science","Ethics","Medicine/Biology","Arts & Literature","Pharmacology","Media Studies","Law and Ethics","Military History","Acoustics","Publishing","Neuroscience","Cybersecurity","Earth Science","Theater Arts","Culinary Arts","Maritime History","Systems Theory","Public Policy","Library Science","Business Studies","Logic and Reasoning","Architecture","Higher Education","Academic Writing","Musicology","Nutrition","Education Technology","Law/Political Science","General Academic"];

describe("learnRank", () => {
  it("puts hand-made words first, then unrated lists, then rated lists from easiest to hardest", () => {
    const curated = learnRank("curated", 50);
    const ielts = learnRank("csv", 900);
    const easy = learnRank("csv", 999, 1);
    const hard = learnRank("csv", 0, 5);
    expect(curated).toBeLessThan(ielts);
    expect(ielts).toBeLessThan(easy);
    expect(easy).toBeLessThan(hard);
  });
  it("keeps the source file's order within a tier", () => {
    expect(learnRank("csv", 3)).toBeLessThan(learnRank("csv", 4));
  });
});

describe("difficulty", () => {
  it("reads the TOEFL set's difficulty column", () => {
    expect(mapCsvRow({ word: "deficit", pos: "noun", difficulty: "5", theme: "Economics", definition_en: "a shortfall" })?.difficulty).toBe(5);
  });
  it("ignores missing or out-of-range values", () => {
    expect(mapCsvRow({ word: "deficit", definition: "a shortfall" })?.difficulty).toBeUndefined();
    expect(mapCsvRow({ word: "deficit", definition: "a shortfall", difficulty: "9" })?.difficulty).toBeUndefined();
  });
});
