import "server-only";
import { cacheLife } from "next/cache";
import { normalize } from "./validation";
import { buildPartnerLists, partnerSuggestions, posKind, type DatamuseLists, type DatamuseWord, type PartnerLists, type PosKind, type WordPartners } from "./partners";

/**
 * Word partners from the Datamuse API (https://www.datamuse.com/api/), which draws these relations from Google Books
 * Ngrams. Free and keyless up to 100,000 requests a day; results are cached per word, so each word costs 2-3 requests
 * per cache lifetime.
 */

const DATAMUSE = "https://api.datamuse.com/words";
const TIMEOUT_MS = 2500;
const MAX = 60;

async function datamuse(rel: string, word: string): Promise<DatamuseWord[]> {
  const url = `${DATAMUSE}?${new URLSearchParams({ [rel]: word, max: String(MAX) })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Datamuse answered ${res.status}`);
  const data: unknown = await res.json();
  if (!Array.isArray(data)) throw new Error("Unexpected Datamuse response");
  return data.filter((d): d is DatamuseWord => typeof d?.word === "string");
}

/** Cached for weeks. Throws on any failure, so a failed lookup is never cached. */
async function fetchPartnerLists(word: string, pos: PosKind): Promise<PartnerLists> {
  "use cache";
  cacheLife("weeks");
  const [bga, bgb, jjb, jja] = await Promise.all([
    datamuse("rel_bga", word),
    datamuse("rel_bgb", word),
    pos === "noun" ? datamuse("rel_jjb", word) : Promise.resolve(undefined),
    pos === "adj" ? datamuse("rel_jja", word) : Promise.resolve(undefined),
  ]);
  const raw: DatamuseLists = { bga, bgb, jjb, jja };
  return buildPartnerLists(word, pos, raw);
}

const EMPTY: PartnerLists = { before: [], after: [] };

/** Corpus partner lists for a word, or empty lists when the word has several parts or Datamuse can't be reached. */
export async function getPartnerLists(word: string, pos: string): Promise<PartnerLists> {
  const w = normalize(word);
  if (!w || /\s/.test(w) || process.env.WORD_PARTNERS === "off") return EMPTY;
  try {
    return await fetchPartnerLists(w, posKind(pos));
  } catch (e) {
    console.warn("[partners]", w, e instanceof Error ? e.message : e);
    return EMPTY;
  }
}

export async function getWordPartners(word: { word: string; pos: string; seedCollocations: string[] }): Promise<WordPartners> {
  const lists = await getPartnerLists(word.word, word.pos);
  return { lists, suggestions: partnerSuggestions(word.word, posKind(word.pos), lists, word.seedCollocations) };
}
