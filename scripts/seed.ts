/**
 * Seed / import words.
 *   npm run seed                 -> data/words.json, then data/words.csv if present
 *   npm run seed -- path/to.csv  -> data/words.json, then that CSV (e.g. a Kaggle dataset)
 * Idempotent. The hand-made words in data/words.json are the source of truth for the
 * fields they fill; CSV rows are merged in without overwriting them (see mergeWord).
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { mapCsvRow, mergeWord, type WordInput } from "../src/lib/import";

function loadCsv(): WordInput[] {
  const csv = process.argv[2] ?? path.join("data", "words.csv");
  if (!fs.existsSync(csv)) {
    if (process.argv[2]) throw new Error(`File not found: ${csv}`);
    return [];
  }
  const parsed = Papa.parse<Record<string, string>>(fs.readFileSync(csv, "utf8").replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: true,
  });
  const rows = parsed.data.map(mapCsvRow).filter((r): r is WordInput => r !== null);
  console.log(`Parsed ${rows.length}/${parsed.data.length} usable rows from ${csv}`);
  return rows;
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
  };
}

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX) || 5 }),
  });

  const curated = JSON.parse(fs.readFileSync(path.join("data", "words.json"), "utf8")) as WordInput[];
  for (const w of curated) {
    await prisma.word.upsert({ where: { slug: w.slug }, create: { slug: w.slug, ...toData(w) }, update: toData(w) });
  }
  console.log(`Seeded ${curated.length} hand-made words`);

  const rows = loadCsv();
  if (rows.length) {
    const existing = new Map(
      (await prisma.word.findMany()).map((w) => [
        w.slug,
        { ...w, wordFamily: (w.wordFamily ?? {}) as Record<string, string>, example: w.example ?? undefined } as WordInput,
      ]),
    );
    let added = 0;
    let merged = 0;
    for (const row of rows) {
      const prev = existing.get(row.slug) ?? null;
      const w = mergeWord(prev, row);
      await prisma.word.upsert({ where: { slug: w.slug }, create: { slug: w.slug, ...toData(w) }, update: toData(w) });
      existing.set(w.slug, w);
      if (prev) merged++;
      else added++;
    }
    console.log(`Imported CSV: ${added} new words, ${merged} merged into existing ones`);
  }
  console.log(`Total words: ${await prisma.word.count()}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
