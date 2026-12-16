import { z } from "zod";

/** Shared by the server (checking) and the client (showing and applying fixes). No server-only imports here. */

export type GrammarKind = "grammar" | "spelling" | "punctuation";

export type GrammarIssue = {
  /** Position of the problem in the checked text (UTF-16 code units, like JS string indexes). */
  offset: number;
  length: number;
  message: string;
  /** Up to 3 suggested replacements for text.slice(offset, offset + length). May be empty. */
  replacements: string[];
  kind: GrammarKind;
};

/** What a sentence check returns to the client: the exact text that was checked and its problems. */
export type GrammarReport = { text: string; issues: GrammarIssue[] };

export const MAX_REPLACEMENTS = 3;

// ---------------------------------------------------------------------------
// LanguageTool (https://languagetool.org/http-api/) response parsing
// ---------------------------------------------------------------------------

const LtMatch = z.object({
  message: z.string(),
  offset: z.number().int().nonnegative(),
  length: z.number().int().positive(),
  replacements: z.array(z.object({ value: z.string() })).default([]),
  rule: z
    .object({
      id: z.string().optional(),
      issueType: z.string().optional(),
      category: z.object({ id: z.string().optional() }).optional(),
    })
    .optional(),
});
const LtResponse = z.object({ matches: z.array(z.unknown()).default([]) });

/**
 * Issue types we don't show a learner: style advice, regional spelling preferences (IELTS accepts British and
 * American English), and typography such as curly quotes or spacing.
 */
const IGNORED_ISSUE_TYPES = new Set(["style", "locale-violation", "typographical", "whitespace", "register", "terminology"]);
const IGNORED_CATEGORIES = new Set(["STYLE", "TYPOGRAPHY", "REDUNDANCY", "PLAIN_ENGLISH", "WIKIPEDIA"]);

function kindOf(issueType: string | undefined, categoryId: string | undefined): GrammarKind {
  if (issueType === "misspelling" || categoryId === "TYPOS") return "spelling";
  if (categoryId === "PUNCTUATION") return "punctuation";
  return "grammar";
}

/** A capitalised word in the middle of a sentence is most likely a name ("I visited Mandalay"), not a typo. */
function looksLikeName(text: string, offset: number, length: number): boolean {
  const word = text.slice(offset, offset + length);
  if (!/^[A-Z][a-z]/.test(word)) return false;
  const before = text.slice(0, offset).trimEnd();
  return before.length > 0 && !/[.!?]$/.test(before);
}

function cleanReplacements(values: string[], original: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (!v || v === original || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= MAX_REPLACEMENTS) break;
  }
  return out;
}

/** Drop issues that overlap an earlier one, so fixes can be applied one at a time. Input must be sorted by offset. */
function withoutOverlaps(issues: GrammarIssue[]): GrammarIssue[] {
  const out: GrammarIssue[] = [];
  let end = -1;
  for (const i of issues) {
    if (i.offset < end) continue;
    out.push(i);
    end = i.offset + i.length;
  }
  return out;
}

export function parseLanguageTool(raw: unknown, text: string): GrammarIssue[] {
  const res = LtResponse.safeParse(raw);
  if (!res.success) throw new Error("Unexpected LanguageTool response");
  const issues: GrammarIssue[] = [];
  for (const m of res.data.matches) {
    const parsed = LtMatch.safeParse(m);
    if (!parsed.success) continue;
    const { message, offset, length, replacements, rule } = parsed.data;
    if (offset + length > text.length) continue;
    const issueType = rule?.issueType;
    const categoryId = rule?.category?.id;
    if (issueType && IGNORED_ISSUE_TYPES.has(issueType)) continue;
    if (categoryId && IGNORED_CATEGORIES.has(categoryId)) continue;
    const kind = kindOf(issueType, categoryId);
    if (kind === "spelling" && looksLikeName(text, offset, length)) continue;
    const original = text.slice(offset, offset + length);
    issues.push({ offset, length, message, replacements: cleanReplacements(replacements.map((r) => r.value), original), kind });
  }
  return withoutOverlaps(issues.sort((a, b) => a.offset - b.offset));
}

// ---------------------------------------------------------------------------
// Claude response mapping: the model quotes the wrong words, we find them in the text.
// ---------------------------------------------------------------------------

export const ClaudeGrammarSchema = z.object({
  issues: z.array(
    z.object({
      /** The exact wrong words, copied from the sentence. */
      wrong: z.string(),
      /** The corrected words that replace them. */
      fix: z.string(),
      /** One short sentence a B1 learner understands. */
      explanation: z.string(),
      kind: z.enum(["grammar", "spelling", "punctuation"]),
    }),
  ),
});
export type ClaudeGrammar = z.infer<typeof ClaudeGrammarSchema>;

export function issuesFromQuotes(result: ClaudeGrammar, text: string): GrammarIssue[] {
  const issues: GrammarIssue[] = [];
  let from = 0;
  for (const q of result.issues) {
    if (!q.wrong) continue;
    // Search after the previous issue first (the model lists them in order), then anywhere.
    let offset = text.indexOf(q.wrong, from);
    if (offset < 0) offset = text.indexOf(q.wrong);
    if (offset < 0) continue;
    from = offset + q.wrong.length;
    issues.push({
      offset,
      length: q.wrong.length,
      message: q.explanation,
      replacements: cleanReplacements([q.fix], q.wrong),
      kind: q.kind,
    });
  }
  return withoutOverlaps(issues.sort((a, b) => a.offset - b.offset));
}

// ---------------------------------------------------------------------------
// Applying a fix on the client
// ---------------------------------------------------------------------------

/**
 * Replace issue `index` with `value` and move the later issues so their offsets still point at the right words.
 * The fixed issue is removed; any issue it overlapped is dropped.
 */
export function applyFix(report: GrammarReport, index: number, value: string): GrammarReport {
  const target = report.issues[index];
  if (!target) return report;
  const start = target.offset;
  const end = target.offset + target.length;
  const text = report.text.slice(0, start) + value + report.text.slice(end);
  const delta = value.length - target.length;
  const issues: GrammarIssue[] = [];
  report.issues.forEach((i, n) => {
    if (n === index) return;
    const iEnd = i.offset + i.length;
    if (iEnd <= start) issues.push(i);
    else if (i.offset >= end) issues.push({ ...i, offset: i.offset + delta });
  });
  return { text, issues };
}

/** Split text into plain and flagged pieces, for underlining the problems. */
export function segments(report: GrammarReport): { text: string; issue: number | null }[] {
  const out: { text: string; issue: number | null }[] = [];
  let pos = 0;
  report.issues.forEach((i, n) => {
    if (i.offset > pos) out.push({ text: report.text.slice(pos, i.offset), issue: null });
    out.push({ text: report.text.slice(i.offset, i.offset + i.length), issue: n });
    pos = i.offset + i.length;
  });
  if (pos < report.text.length) out.push({ text: report.text.slice(pos), issue: null });
  return out;
}
