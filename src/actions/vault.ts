"use server";
import { refresh } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { checkCollocation, checkSentence, checkSynonym, normalize, wordForms, type SentenceNudge } from "@/lib/validation";

export type VaultEdit = { collocation: string; synonyms: [string, string]; sentence: string; mnemonicNote: string };

export async function updateLearned(wordId: string, input: VaultEdit): Promise<{ ok: boolean; reason?: string; nudges?: SentenceNudge[] }> {
  const user = await requireUser();
  const progress = await prisma.userWordProgress.findUnique({
    where: { userId_wordId: { userId: user.id, wordId } },
    include: { word: true },
  });
  if (!progress || progress.status !== "LEARNED") return { ok: false, reason: "This word isn't in your vault." };
  const w = progress.word;
  const forms = wordForms(w.word, (w.wordFamily ?? {}) as Record<string, string>);

  const col = checkCollocation(input.collocation, forms, w.seedCollocations);
  if (!col.ok) return { ok: false, reason: col.reason };
  for (const s of input.synonyms) {
    const c = checkSynonym(s, w.word, w.seedSynonyms);
    if (!c.ok) return { ok: false, reason: c.reason };
  }
  if (normalize(input.synonyms[0]) === normalize(input.synonyms[1])) return { ok: false, reason: "Enter two different synonyms." };
  const sent = checkSentence(input.sentence, forms, w.definition);
  if (!sent.ok) return { ok: false, reason: sent.reason };
  if (input.mnemonicNote.length > 280) return { ok: false, reason: "Keep your memory note under 280 characters." };

  await prisma.userWordProgress.update({
    where: { id: progress.id },
    data: {
      userCollocation: input.collocation.trim(),
      userSynonyms: input.synonyms.map((s) => s.trim()),
      personalSentence: input.sentence.trim(),
      mnemonicNote: input.mnemonicNote.trim() || null,
    },
  });
  refresh();
  // Edits are saved even with nudges; we just surface them.
  return { ok: true, nudges: sent.nudges };
}
