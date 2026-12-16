/**
 * Seed / import words.
 *   npm run seed                 -> data/words.json, then data/ielts.csv and data/words.csv if present
 *   npm run seed -- path/to.csv  -> data/words.json, then that CSV (e.g. a Kaggle dataset)
 * Idempotent. The hand-made words in data/words.json are the source of truth for the
 * fields they fill; CSV rows are merged in without overwriting them (see mergeWord).
 * Each word also gets a learnRank (the order new words are offered in); a word found in
 * several lists keeps its best (lowest) rank.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { learnRank, mapCsvRow, mergeWord, type WordInput } from "../src/lib/import";

/** In priority order: the IELTS topic list is ranked before the TOEFL set. */
const DEFAULT_CSVS = [path.join("data", "ielts.csv"), path.join("data", "words.csv")];

function loadCsv(csv: string): WordInput[] {
  const parsed = Papa.parse<Record<string, string>>(fs.readFileSync(csv, "utf8").replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: true,
  });
  const rows = parsed.data.map(mapCsvRow).filter((r): r is WordInput => r !== null);
  console.log(`Parsed ${rows.length}/${parsed.data.length} usable rows from ${csv}`);
  return rows;
}

function csvFiles(): string[] {
  const arg = process.argv[2];
  if (arg) {
    if (!fs.existsSync(arg)) throw new Error(`File not found: ${arg}`);
    return [arg];
  }
  return DEFAULT_CSVS.filter((f) => fs.existsSync(f));
}

function toData(w: WordInput) {
  return {
    word: w.word,
    pos: w.pos,
    definition: w.definition,
    topicTag: w.topicTag,
    registerBadge: w.registerBadge,
    wordFamily: w.wordFamily,
    seedSynonyms: w.seedSynonyms,
    seedCollocations: w.seedCollocations,
    ...(w.example ? { example: w.example } : {}),
    ...(w.difficulty ? { difficulty: w.difficulty } : {}),
  };
}

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX) || 5 }),
  });

  const curated = JSON.parse(fs.readFileSync(path.join("data", "words.json"), "utf8")) as WordInput[];
  for (const [i, w] of curated.entries()) {
    const data = { ...toData(w), learnRank: learnRank("curated", i) };
    await prisma.word.upsert({ where: { slug: w.slug }, create: { slug: w.slug, ...data }, update: data });
  }
  console.log(`Seeded ${curated.length} hand-made words`);

  const files = csvFiles();
  if (files.length) {
    const existing = new Map(
      (await prisma.word.findMany()).map((w) => [
        w.slug,
        {
          input: {
            ...w,
            wordFamily: (w.wordFamily ?? {}) as Record<string, string>,
            example: w.example ?? undefined,
            difficulty: w.difficulty ?? undefined,
          } as WordInput,
          rank: w.learnRank,
        },
      ]),
    );
    for (const csv of files) {
      let added = 0;
      let merged = 0;
      for (const [i, row] of loadCsv(csv).entries()) {
        const prev = existing.get(row.slug) ?? null;
        const w = mergeWord(prev?.input ?? null, row);
        const rank = Math.min(prev?.rank ?? Infinity, learnRank("csv", i, row.difficulty));
        const data = { ...toData(w), learnRank: rank };
        await prisma.word.upsert({ where: { slug: w.slug }, create: { slug: w.slug, ...data }, update: data });
        existing.set(w.slug, { input: w, rank });
        if (prev) merged++;
        else added++;
      }
      console.log(`Imported ${csv}: ${added} new words, ${merged} merged into existing ones`);
    }
  }
  console.log(`Total words: ${await prisma.word.count()}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
