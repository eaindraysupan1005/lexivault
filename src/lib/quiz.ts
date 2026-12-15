export type PoolItem = {
  wordId: string;
  word: string;
  pos: string;
  sentence: string;
  collocation: string;
  synonyms: string[];
  seedCollocations: string[];
  wordFamily: Record<string, string>;
  /** All dictionary synonyms; never offered as wrong options. */
  seedSynonyms?: string[];
};

export type QuestionKind = "CLOZE" | "COLLOCATION" | "FAMILY" | "SYNONYM";

export type QuizQuestion = {
  id: string;
  kind: QuestionKind;
  wordId: string;
  prompt: string;
  options: string[];
  answer: string;
};

/** Fallback distractors for tiny pools. */
const COMMON_WORDS = [
  "significant", "convenient", "reluctant", "crucial", "diverse", "inevitable", "remarkable", "tremendous",
  "obsolete", "vibrant", "hectic", "affordable", "spontaneous", "tedious", "rewarding", "overwhelming",
];
const COMMON_COLLOCATIONS = ["make progress", "take part", "pay attention", "draw a conclusion", "raise awareness", "meet a deadline"];

const BLANK = "____";

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Pick up to 3 distinct distractors (case-insensitive) that differ from the answer. */
function pickOptions(answer: string, candidates: string[], fallback: string[], rand: () => number): string[] | null {
  const seen = new Set([answer.toLowerCase()]);
  const out: string[] = [];
  for (const c of [...shuffle(candidates, rand), ...shuffle(fallback, rand)]) {
    const k = c.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(c.trim());
    if (out.length === 3) break;
  }
  if (out.length < 1) return null;
  return shuffle([answer, ...out], rand);
}

function makeCloze(item: PoolItem, pool: PoolItem[], rand: () => number): Omit<QuizQuestion, "id"> | null {
  const re = new RegExp(`\\b${escapeRe(item.word)}\\w*`, "i");
  const m = item.sentence.match(re);
  if (!m) return null;
  const answer = m[0];
  const samePos = pool.filter((p) => p.wordId !== item.wordId && p.pos === item.pos).map((p) => p.word);
  const others = pool.filter((p) => p.wordId !== item.wordId).map((p) => p.word);
  const options = pickOptions(answer, [...samePos, ...others], COMMON_WORDS, rand);
  if (!options) return null;
  return { kind: "CLOZE", wordId: item.wordId, prompt: item.sentence.replace(re, BLANK), options, answer };
}

function makeCollocation(item: PoolItem, pool: PoolItem[], rand: () => number): Omit<QuizQuestion, "id"> | null {
  const answer = item.collocation || item.seedCollocations[0];
  if (!answer) return null;
  const target = item.word.toLowerCase();
  const others = pool
    .filter((p) => p.wordId !== item.wordId)
    .flatMap((p) => [p.collocation, ...p.seedCollocations])
    .filter((c) => !c.toLowerCase().includes(target));
  const fallback = COMMON_COLLOCATIONS.filter((c) => !c.toLowerCase().includes(target));
  const options = pickOptions(answer, others, fallback, rand);
  if (!options) return null;
  return {
    kind: "COLLOCATION",
    wordId: item.wordId,
    prompt: `Which is a natural collocation with “${item.word}”?`,
    options,
    answer,
  };
}

function makeFamily(item: PoolItem, _pool: PoolItem[], rand: () => number): Omit<QuizQuestion, "id"> | null {
  const entries = Object.entries(item.wordFamily).filter(([, v]) => v && v.toLowerCase() !== item.word.toLowerCase());
  if (entries.length === 0) return null;
  const [form, answer] = entries[Math.floor(rand() * entries.length)];
  const siblings = [item.word, ...entries.map(([, v]) => v)];
  const options = pickOptions(answer, siblings, [], rand);
  if (!options) return null;
  return {
    kind: "FAMILY",
    wordId: item.wordId,
    prompt: `What is the ${form} form of “${item.word}”?`,
    options,
    answer,
  };
}

function makeSynonym(item: PoolItem, pool: PoolItem[], rand: () => number): Omit<QuizQuestion, "id"> | null {
  const own = item.synonyms.filter(Boolean);
  if (own.length === 0) return null;
  const answer = own[Math.floor(rand() * own.length)];
  // Anything that is also a valid synonym of this word must never appear as a wrong option.
  const ownSet = new Set([...own, ...(item.seedSynonyms ?? [])].map((s) => s.trim().toLowerCase()));
  const others = pool
    .filter((p) => p.wordId !== item.wordId)
    .flatMap((p) => [p.word, ...p.synonyms])
    .filter((s) => !ownSet.has(s.toLowerCase()) && s.toLowerCase() !== item.word.toLowerCase());
  const fallback = COMMON_WORDS.filter((s) => !ownSet.has(s) && s !== item.word.toLowerCase());
  const options = pickOptions(answer, others, fallback, rand);
  if (!options) return null;
  return { kind: "SYNONYM", wordId: item.wordId, prompt: `Which word is closest in meaning to “${item.word}”?`, options, answer };
}

const MAKERS = [makeCloze, makeCollocation, makeSynonym, makeFamily];

/** Deterministic (given rand) MCQ builder over the user's learned pool. */
export function buildQuiz(pool: PoolItem[], count: number, rand: () => number = Math.random): QuizQuestion[] {
  if (pool.length === 0 || count <= 0) return [];
  const questions: QuizQuestion[] = [];
  const used = new Set<string>();
  const order = shuffle(pool, rand);
  // Round-robin over words and question kinds so the quiz is varied.
  for (let round = 0; round < MAKERS.length && questions.length < count; round++) {
    for (let i = 0; i < order.length && questions.length < count; i++) {
      const item = order[i];
      for (let k = 0; k < MAKERS.length; k++) {
        const maker = MAKERS[(i + round + k) % MAKERS.length];
        const key = `${item.wordId}:${maker.name}`;
        if (used.has(key)) continue;
        const q = maker(item, pool, rand);
        if (!q) {
          used.add(key);
          continue;
        }
        used.add(key);
        questions.push({ ...q, id: `${q.kind.toLowerCase()}-${item.wordId}-${questions.length}` });
        break;
      }
    }
  }
  return questions;
}

export function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function scoreQuiz(questions: QuizQuestion[], answers: string[]): number {
  return questions.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
}
