import { normalize } from "./validation";

/**
 * Natural word partners (collocations) from real English, via the Datamuse API's Google Books Ngram relations.
 * This file is pure (no network), so the client can use it too. Fetching lives in partners-source.ts.
 */

/** Words seen right before and right after the target word in real English, most frequent first. */
export type PartnerLists = { before: string[]; after: string[] };

/** What a Learn page gets: the lists to check against, and ready-made phrases to suggest. */
export type WordPartners = { lists: PartnerLists; suggestions: string[] };

export type DatamuseWord = { word: string; score?: number };

/** Raw Datamuse answers for one word. jjb/jja are only fetched for nouns/adjectives. */
export type DatamuseLists = { bga: DatamuseWord[]; bgb: DatamuseWord[]; jjb?: DatamuseWord[]; jja?: DatamuseWord[] };

export type PosKind = "noun" | "adj" | "verb" | "other";

export const PREPOSITIONS = new Set([
  "about", "across", "against", "among", "at", "between", "by", "for", "from", "in", "into", "of", "on", "over",
  "through", "to", "towards", "toward", "under", "upon", "with", "within", "without",
]);

/** Words too general to count as a partner: articles, pronouns, auxiliaries, conjunctions, intensifiers. */
export const FUNCTION_WORDS = new Set([
  "a", "an", "the", "this", "that", "these", "those", "my", "your", "his", "her", "its", "our", "their", "some", "any",
  "no", "every", "each", "is", "are", "was", "were", "be", "been", "being", "am", "has", "have", "had", "do", "does",
  "did", "will", "would", "can", "could", "should", "may", "might", "must", "shall", "and", "or", "but", "nor", "so",
  "if", "than", "then", "as", "it", "he", "she", "they", "we", "you", "i", "me", "him", "them", "us", "who", "which",
  "what", "not", "also", "very", "more", "most", "such", "there", "here", "s", "all", "one",
]);

/** Words skipped when looking for the partner next to the target: "make AN impact", "MY daily routine". */
const DETERMINERS = new Set(["a", "an", "the", "this", "that", "these", "those", "my", "your", "his", "her", "its", "our", "their", "some", "any"]);

export function posKind(pos: string): PosKind {
  const p = pos.trim().toLowerCase();
  if (p.startsWith("n")) return "noun";
  if (p.startsWith("adj") || p === "a") return "adj";
  if (p.startsWith("v")) return "verb";
  return "other";
}

const WORD_RE = /^[a-z][a-z'-]*$/;

function clean(list: DatamuseWord[] | undefined, target: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const { word } of list ?? []) {
    const w = normalize(word);
    if (!WORD_RE.test(w) || w === target || FUNCTION_WORDS.has(w) || seen.has(w)) continue;
    seen.add(w);
    out.push(w);
  }
  return out;
}

function merge(...lists: string[][]): string[] {
  return [...new Set(lists.flat())];
}

export function buildPartnerLists(word: string, pos: PosKind, raw: DatamuseLists): PartnerLists {
  const w = normalize(word);
  const bga = clean(raw.bga, w);
  const bgb = clean(raw.bgb, w);
  if (pos === "noun") return { before: merge(clean(raw.jjb, w), bgb), after: bga };
  if (pos === "adj") return { before: bgb, after: merge(clean(raw.jja, w), bga) };
  return { before: bgb, after: bga };
}

const content = (l: string[]) => l.filter((w) => !PREPOSITIONS.has(w));
const preps = (l: string[]) => l.filter((w) => PREPOSITIONS.has(w));

export const MAX_SUGGESTIONS = 10;

/** Phrases to show the learner: the hand-made seeds first, then the most frequent corpus partners. */
export function partnerSuggestions(word: string, pos: PosKind, lists: PartnerLists, seeds: string[]): string[] {
  const w = normalize(word);
  const before = (l: string[]) => l.map((b) => `${b} ${w}`);
  const after = (l: string[]) => l.map((a) => `${w} ${a}`);
  let corpus: string[];
  if (pos === "noun") corpus = [...before(content(lists.before).slice(0, 6)), ...after(preps(lists.after).slice(0, 2))];
  else if (pos === "adj") corpus = [...after(content(lists.after).slice(0, 5)), ...before(content(lists.before).slice(0, 2)), ...after(preps(lists.after).slice(0, 1))];
  else corpus = [...after(content(lists.after).slice(0, 5)), ...after(preps(lists.after).slice(0, 2)), ...before(content(lists.before).slice(0, 1))];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of [...seeds, ...corpus]) {
    const key = normalize(p);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}

const tokens = (s: string) => normalize(s).match(/[a-z0-9'-]+/g) ?? [];

/**
 * True when the word right before the target (skipping a/the/my…) is a frequent left partner, or the word right after
 * it is a frequent right partner. Only single-word targets are checked; `forms` are the word's accepted forms.
 */
export function matchesPartners(input: string, forms: string[], lists: PartnerLists): boolean {
  const words = tokens(input);
  const single = new Set(forms.filter((f) => !f.includes(" ")));
  const i = words.findIndex((t) => single.has(t));
  if (i < 0) return false;
  const before = new Set(lists.before);
  const after = new Set(lists.after);
  let l = i - 1;
  while (l >= 0 && DETERMINERS.has(words[l])) l--;
  if (l >= 0 && before.has(words[l])) return true;
  let r = i + 1;
  while (r < words.length && DETERMINERS.has(words[r])) r++;
  return r < words.length && after.has(words[r]);
}
