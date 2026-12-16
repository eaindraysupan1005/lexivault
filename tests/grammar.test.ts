import { describe, expect, it } from "vitest";
import { applyFix, issuesFromQuotes, parseGeminiGrammar, parseLanguageTool, segments } from "@/lib/grammar";

const text = "I has went to the market yesterday.";

function lt(matches: object[]) {
  return { software: { name: "LanguageTool" }, matches };
}

describe("parseLanguageTool", () => {
  it("maps grammar and spelling matches with offsets and up to 3 replacements", () => {
    const raw = lt([
      {
        message: "Use “have” with “I”.",
        offset: 2,
        length: 3,
        replacements: [{ value: "have" }, { value: "had" }, { value: "have" }, { value: "x" }, { value: "y" }],
        rule: { id: "HAVE_PART_AGREEMENT", issueType: "grammar", category: { id: "GRAMMAR" } },
      },
      {
        message: "Possible spelling mistake.",
        offset: 6,
        length: 4,
        replacements: [{ value: "gone" }],
        rule: { id: "MORFOLOGIK_RULE_EN_GB", issueType: "misspelling", category: { id: "TYPOS" } },
      },
    ]);
    expect(parseLanguageTool(raw, text)).toEqual([
      { offset: 2, length: 3, message: "Use “have” with “I”.", replacements: ["have", "had", "x"], kind: "grammar" },
      { offset: 6, length: 4, message: "Possible spelling mistake.", replacements: ["gone"], kind: "spelling" },
    ]);
  });

  it("drops style, regional spelling and typography advice", () => {
    const raw = lt([
      { message: "Style", offset: 0, length: 1, replacements: [], rule: { issueType: "style" } },
      { message: "US spelling", offset: 0, length: 1, replacements: [], rule: { issueType: "locale-violation" } },
      { message: "Quotes", offset: 0, length: 1, replacements: [], rule: { issueType: "typographical" } },
      { message: "Redundant", offset: 0, length: 1, replacements: [], rule: { issueType: "grammar", category: { id: "REDUNDANCY" } } },
    ]);
    expect(parseLanguageTool(raw, text)).toEqual([]);
  });

  it("ignores spelling matches on capitalised names mid-sentence", () => {
    const t = "I visited Mandalay last year.";
    const raw = lt([{ message: "Spelling", offset: 10, length: 8, replacements: [{ value: "Mandala" }], rule: { issueType: "misspelling" } }]);
    expect(parseLanguageTool(raw, t)).toEqual([]);
  });

  it("skips matches outside the text and overlapping matches", () => {
    const raw = lt([
      { message: "a", offset: 2, length: 8, replacements: [], rule: { issueType: "grammar" } },
      { message: "b", offset: 6, length: 4, replacements: [], rule: { issueType: "grammar" } },
      { message: "c", offset: 30, length: 50, replacements: [], rule: { issueType: "grammar" } },
    ]);
    expect(parseLanguageTool(raw, text).map((i) => i.message)).toEqual(["a"]);
  });

  it("rejects a response that isn't LanguageTool's", () => {
    expect(() => parseLanguageTool({ matches: "nope" }, text)).toThrow();
  });
});

describe("issuesFromQuotes", () => {
  it("finds the quoted words in order and drops quotes that aren't in the text", () => {
    const issues = issuesFromQuotes(
      {
        issues: [
          { wrong: "has went", fix: "went", explanation: "Use the past simple.", kind: "grammar" },
          { wrong: "yesterdy", fix: "yesterday", explanation: "Spelling.", kind: "spelling" },
        ],
      },
      text,
    );
    expect(issues).toEqual([{ offset: 2, length: 8, message: "Use the past simple.", replacements: ["went"], kind: "grammar" }]);
  });

  it("uses the later occurrence when a quote repeats", () => {
    const t = "I go to school and I go to work.";
    const issues = issuesFromQuotes(
      {
        issues: [
          { wrong: "I go", fix: "I went", explanation: "x", kind: "grammar" },
          { wrong: "I go", fix: "I went", explanation: "y", kind: "grammar" },
        ],
      },
      t,
    );
    expect(issues.map((i) => i.offset)).toEqual([0, 19]);
  });
});

describe("applyFix", () => {
  const report = {
    text,
    issues: [
      { offset: 2, length: 3, message: "a", replacements: ["have"], kind: "grammar" as const },
      { offset: 6, length: 4, message: "b", replacements: ["gone"], kind: "grammar" as const },
    ],
  };

  it("replaces the words and shifts later issues", () => {
    const next = applyFix(report, 0, "have");
    expect(next.text).toBe("I have went to the market yesterday.");
    expect(next.issues).toEqual([{ ...report.issues[1], offset: 7 }]);
    expect(next.text.slice(7, 11)).toBe("went");
    const done = applyFix(next, 0, "gone");
    expect(done).toEqual({ text: "I have gone to the market yesterday.", issues: [] });
  });

  it("leaves the report alone for an unknown index", () => {
    expect(applyFix(report, 5, "x")).toBe(report);
  });
});

describe("segments", () => {
  it("splits the text into plain and flagged parts", () => {
    const parts = segments({ text: "I has a cat", issues: [{ offset: 2, length: 3, message: "", replacements: [], kind: "grammar" }] });
    expect(parts).toEqual([
      { text: "I ", issue: null },
      { text: "has", issue: 0 },
      { text: " a cat", issue: null },
    ]);
  });
});

describe("parseGeminiGrammar", () => {
  const issue = { wrong: "has went", fix: "went", explanation: "Use the past simple.", kind: "grammar" };
  const reply = (parts: unknown[], finishReason = "STOP") => ({ candidates: [{ finishReason, content: { role: "model", parts } }] });

  it("reads the JSON answer and skips thought parts", () => {
    const raw = reply([{ text: "thinking...", thought: true }, { text: JSON.stringify({ issues: [issue] }) }]);
    expect(parseGeminiGrammar(raw)).toEqual({ issues: [issue] });
  });

  it("joins JSON split across parts", () => {
    const json = JSON.stringify({ issues: [] });
    expect(parseGeminiGrammar(reply([{ text: json.slice(0, 5) }, { text: json.slice(5) }]))).toEqual({ issues: [] });
  });

  it("throws on a cut-off, blocked or malformed answer", () => {
    expect(() => parseGeminiGrammar(reply([{ text: '{"issues": [' }], "MAX_TOKENS"))).toThrow();
    expect(() => parseGeminiGrammar({ promptFeedback: { blockReason: "SAFETY" } })).toThrow();
    expect(() => parseGeminiGrammar(reply([{ text: "not json" }]))).toThrow();
    expect(() => parseGeminiGrammar(reply([{ text: JSON.stringify({ issues: [{ ...issue, kind: "style" }] }) }]))).toThrow();
  });
});
