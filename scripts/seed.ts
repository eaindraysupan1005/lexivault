/**
 * Seed / import words.
 *   npm run seed                 -> data/words.csv if present, else data/words.json
 *   npm run seed -- path/to.csv  -> a specific CSV (e.g. the Kaggle IELTS dataset)
 * Idempotent: upserts by slug.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { mapCsvRow, type WordInput } from "../src/lib/import";

function load(): WordInput[] {
  const arg = process.argv[2];
  const csv = arg ?? path.join("data", "words.csv");
  if (fs.existsSync(csv)) {
    const parsed = Papa.parse<Record<string, string>>(fs.readFileSync(csv, "utf8"), { header: true, skipEmptyLines: true });
    const rows = parsed.data.map(mapCsvRow).filter((r): r is WordInput => r !== null);
    console.log(`Parsed ${rows.length}/${parsed.data.length} usable rows from ${csv}`);
    return rows;
  }
  return JSON.parse(fs.readFileSync(path.join("data", "words.json"), "utf8")) as WordInput[];
}

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const words = load();
  for (const w of words) {
    const data = {
      word: w.word,
      pos: w.pos,
      definition: w.definition,
      topicTag: w.topicTag,
      registerBadge: w.registerBadge,
      wordFamily: w.wordFamily,
      seedSynonyms: w.seedSynonyms,
      seedCollocations: w.seedCollocations,
    };
    await prisma.word.upsert({ where: { slug: w.slug }, create: { slug: w.slug, ...data }, update: data });
  }
  console.log(`Seeded ${words.length} words`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
