import { slugify } from "./slug";
import { getTopic, topicForTheme } from "./topics";

export type Register = "SPOKEN" | "DISCUSSION" | "FORMAL";

export type WordInput = {
  word: string;
  slug: string;
  pos: string;
  definition: string;
  topicTag: string;
  registerBadge: Register;
  seedCollocations: string[];
  seedSynonyms: string[];
  wordFamily: Record<string, string>;
  /** An example sentence from the source dataset, if it has one. */
  example?: string;
  /** 1 (easiest) to 5, if the source dataset rates it. */
  difficulty?: number;
};

const REGISTERS: Register[] = ["SPOKEN", "DISCUSSION", "FORMAL"];

const POS_SHORT: Record<string, string> = {
  adjective: "adj",
  adverb: "adv",
  conjunction: "conj",
  preposition: "prep",
  pronoun: "pron",
};

/** Split a list cell on "|" (our format) or "," (common in Kaggle datasets). */
function splitList(v: string | undefined): string[] {
  const s = v ?? "";
  return s
    .split(s.includes("|") ? "|" : ",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function parseFamily(v: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (v ?? "").split(";")) {
    const [k, val] = part.split(":").map((s) => s?.trim());
    if (k && val) out[k.toLowerCase()] = val;
  }
  return out;
}

/** "adjective" -> "adj", "verb, noun" -> "verb/noun". */
function normalizePos(v: string): string {
  return v
    .split(/\s*[/,]\s*/)
    .filter(Boolean)
    .map((p) => POS_SHORT[p.toLowerCase()] ?? p.toLowerCase())
    .join("/");
}

/** A site topic: a known topic slug, a grouped dataset theme, or the slugified raw value. */
function toTopic(raw: string): string {
  const slug = slugify(raw);
  if (getTopic(slug)) return slug;
  return topicForTheme(raw) ?? slug;
}

/** Explicit register column wins; otherwise difficulty 5 is formal and anything rated is discussion. */
function toRegister(register: string | undefined, difficulty: string | undefined): Register {
  const reg = (register ?? "").toUpperCase() as Register;
  if (REGISTERS.includes(reg)) return reg;
  const d = Number(difficulty);
  if (d >= 5) return "FORMAL";
  if (d > 0) return "DISCUSSION";
  return "SPOKEN";
}

/** Map a CSV row (case-insensitive headers, ours or the Kaggle TOEFL set's) to a WordInput, or null if unusable. */
export function mapCsvRow(row: Record<string, string>): WordInput | null {
  const get = (...keys: string[]) => {
    for (const key of keys) {
      const k = Object.keys(row).find((h) => h.trim().toLowerCase() === key);
      const v = k ? row[k]?.trim() : undefined;
      if (v) return v;
    }
    return undefined;
  };
  const word = (get("word") ?? "").toLowerCase();
  const definition = get("definition", "definition_en") ?? "";
  if (!word || !definition) return null;
  const example = get("example", "example_sentence");
  const difficulty = toDifficulty(get("difficulty"));
  return {
    word,
    slug: slugify(word),
    pos: normalizePos(get("pos") ?? ""),
    definition,
    topicTag: toTopic(get("topic", "theme") ?? "general"),
    registerBadge: toRegister(get("register"), get("difficulty")),
    seedCollocations: splitList(get("collocations")),
    seedSynonyms: splitList(get("synonyms")),
    wordFamily: parseFamily(get("family")),
    ...(example ? { example } : {}),
    ...(difficulty ? { difficulty } : {}),
  };
}

function toDifficulty(v: string | undefined): number | undefined {
  const d = Math.round(Number(v));
  return d >= 1 && d <= 5 ? d : undefined;
}

const RANK_TIER = 100_000;

/**
 * The order new words are offered in (lower first). Hand-made words come first, then
 * words from unrated lists such as the IELTS topic book (most useful for the exam), then
 * rated lists such as the TOEFL set from easiest to hardest. Within a tier, the source
 * file's own order is kept.
 */
export function learnRank(source: "curated" | "csv", index: number, difficulty?: number): number {
  const tier = source === "curated" ? 0 : difficulty ? 1 + difficulty : 1;
  return tier * RANK_TIER + Math.min(Math.max(index, 0), RANK_TIER - 1);
}

/**
 * Combine an imported word with the one already stored under the same slug.
 * Hand-made words win on every field they have filled in; the import only adds
 * an example sentence and any synonyms that aren't there yet.
 */
export function mergeWord(existing: WordInput | null, incoming: WordInput): WordInput {
  if (!existing) return incoming;
  const synonyms = [...existing.seedSynonyms];
  for (const s of incoming.seedSynonyms) {
    if (!synonyms.some((x) => x.toLowerCase() === s.toLowerCase())) synonyms.push(s);
  }
  return {
    ...existing,
    pos: existing.pos || incoming.pos,
    definition: existing.definition || incoming.definition,
    topicTag: existing.topicTag || incoming.topicTag,
    seedCollocations: existing.seedCollocations.length ? existing.seedCollocations : incoming.seedCollocations,
    seedSynonyms: synonyms,
    wordFamily: Object.keys(existing.wordFamily).length ? existing.wordFamily : incoming.wordFamily,
    example: existing.example || incoming.example,
    ...(existing.difficulty || incoming.difficulty ? { difficulty: existing.difficulty || incoming.difficulty } : {}),
  };
}
