import { distance } from "fastest-levenshtein";
import type { SortLabel } from "./topics";
import { matchesPartners, type PartnerLists } from "./partners";

export type Sentiment = "POSITIVE" | "NEGATIVE" | "NEUTRAL";
export type Check = { ok: boolean; verified: boolean; reason?: string };
/** "seed": in the word's hand-made list. "corpus": the pairing is common in real English (Datamuse / Google Books Ngrams). */
export type CollocationCheck = Check & { source?: "seed" | "corpus" };
export type SentenceNudge = "NO_PERSONAL" | "LOOKS_LIKE_DEFINITION";
export type SentenceCheck = { ok: boolean; nudges: SentenceNudge[]; reason?: string };

export const SYNONYM_MAX_DISTANCE = 2;
export const DEFINITION_OVERLAP_LIMIT = 0.6;
export const MAX_SYNONYM = 60;
export const MAX_COLLOCATION = 120;
export const MAX_SENTENCE = 400;

export function normalize(s: string): string {
  return s
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function sortLabelToSentiment(label: SortLabel): Sentiment {
  if (label === "LOVE_IT" || label === "AGREE") return "POSITIVE";
  if (label === "DISLIKE_IT" || label === "DISAGREE") return "NEGATIVE";
  return "NEUTRAL";
}

function tokens(s: string): string[] {
  return normalize(s).match(/[a-z0-9']+/g) ?? [];
}

/** The word, its family members, and simple regular inflections. */
export function wordForms(word: string, family: Record<string, string>): string[] {
  const forms = new Set<string>();
  const bases = [word, ...Object.values(family)].map(normalize).filter(Boolean);
  for (const b of bases) {
    forms.add(b);
    if (b.includes(" ")) continue;
    forms.add(b + "s");
    forms.add(b + "es");
    forms.add(b + "ed");
    forms.add(b + "d");
    forms.add(b + "ing");
    forms.add(b + "er");
    forms.add(b + "ly");
    if (b.endsWith("e")) {
      forms.add(b.slice(0, -1) + "ing");
      forms.add(b.slice(0, -1) + "ed");
    }
    if (/[^aeiou]y$/.test(b)) {
      forms.add(b.slice(0, -1) + "ies");
      forms.add(b.slice(0, -1) + "ied");
    }
    // doubled final consonant (plan -> planned)
    if (/[^aeiou][aeiou][bdgmnprt]$/.test(b)) {
      const last = b.at(-1);
      forms.add(b + last + "ed");
      forms.add(b + last + "ing");
    }
  }
  return [...forms];
}

function containsForm(text: string, forms: string[]): boolean {
  const norm = " " + tokens(text).join(" ") + " ";
  return forms.some((f) => norm.includes(" " + tokens(f).join(" ") + " "));
}

export function checkSynonym(input: string, word: string, seeds: string[]): Check {
  const s = normalize(input);
  if (!s) return { ok: false, verified: false, reason: "Enter a synonym." };
  if (s.length > MAX_SYNONYM) return { ok: false, verified: false, reason: `Keep each synonym under ${MAX_SYNONYM} characters.` };
  if (s === normalize(word)) return { ok: false, verified: false, reason: "A synonym can't be the word itself." };
  const verified = seeds.some((seed) => distance(normalize(seed), s) <= SYNONYM_MAX_DISTANCE);
  return { ok: true, verified };
}

export function checkCollocation(input: string, forms: string[], seeds: string[], corpus?: PartnerLists): CollocationCheck {
  const s = normalize(input);
  if (!s) return { ok: false, verified: false, reason: "Enter a collocation." };
  if (s.length > MAX_COLLOCATION) return { ok: false, verified: false, reason: `Keep the collocation under ${MAX_COLLOCATION} characters.` };
  if (!containsForm(s, forms)) return { ok: false, verified: false, reason: "Include the target word in your collocation." };
  const words = tokens(s);
  const partners = words.filter((w) => !forms.includes(w));
  if (partners.length === 0) return { ok: false, verified: false, reason: "Add a partner word (e.g. a verb, adjective or preposition)." };
  if (seeds.some((seed) => normalize(seed) === s)) return { ok: true, verified: true, source: "seed" };
  if (corpus && matchesPartners(s, forms, corpus)) return { ok: true, verified: true, source: "corpus" };
  return { ok: true, verified: false };
}

const PERSONAL = new Set(["i", "i'm", "i've", "i'd", "i'll", "my", "me", "mine", "myself", "we", "we're", "our", "ours", "us"]);
const STOP = new Set([
  "a", "an", "the", "to", "of", "or", "and", "in", "on", "for", "with", "by", "at", "is", "are", "be", "that",
  "which", "as", "from", "it", "its", "this", "something", "someone", "very", "can",
]);

export function checkSentence(input: string, forms: string[], definition: string): SentenceCheck {
  if (input.trim().length > MAX_SENTENCE) return { ok: false, nudges: [], reason: `Keep your sentence under ${MAX_SENTENCE} characters.` };
  const words = tokens(input);
  if (words.length < 3) return { ok: false, nudges: [], reason: "Write a full sentence (at least 3 words)." };
  if (!containsForm(input, forms)) return { ok: false, nudges: [], reason: "Use the target word in your sentence." };
  const nudges: SentenceNudge[] = [];
  if (!words.some((w) => PERSONAL.has(w))) nudges.push("NO_PERSONAL");
  const defTokens = [...new Set(tokens(definition).filter((t) => !STOP.has(t)))];
  if (defTokens.length > 0) {
    const set = new Set(words);
    const overlap = defTokens.filter((t) => set.has(t)).length / defTokens.length;
    if (overlap > DEFINITION_OVERLAP_LIMIT) nudges.push("LOOKS_LIKE_DEFINITION");
  }
  return { ok: true, nudges };
}
