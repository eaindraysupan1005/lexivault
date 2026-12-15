import { slugify } from "./slug";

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
};

const REGISTERS: Register[] = ["SPOKEN", "DISCUSSION", "FORMAL"];

function splitList(v: string | undefined): string[] {
  return (v ?? "")
    .split("|")
    .map((s) => s.trim())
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

/** Map a CSV row (case-insensitive headers) to a WordInput, or null if unusable. */
export function mapCsvRow(row: Record<string, string>): WordInput | null {
  const get = (key: string) => {
    const k = Object.keys(row).find((h) => h.trim().toLowerCase() === key);
    return k ? row[k]?.trim() : undefined;
  };
  const word = (get("word") ?? "").toLowerCase();
  const definition = get("definition") ?? "";
  if (!word || !definition) return null;
  const reg = (get("register") ?? "").toUpperCase() as Register;
  return {
    word,
    slug: slugify(word),
    pos: get("pos") ?? "",
    definition,
    topicTag: slugify(get("topic") ?? "general"),
    registerBadge: REGISTERS.includes(reg) ? reg : "SPOKEN",
    seedCollocations: splitList(get("collocations")),
    seedSynonyms: splitList(get("synonyms")),
    wordFamily: parseFamily(get("family")),
  };
}
