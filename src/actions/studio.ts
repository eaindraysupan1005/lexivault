"use server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getLearnedPool } from "@/lib/pool";
import { studioConfigured, studioMindMap, studioPalace } from "@/lib/studio-ai";
import { AiBusyError, AiFormatError, cacheKey, type ArtifactType } from "@/lib/ai-schema";
import { releaseAiUse, reserveAiUse } from "@/lib/ai-usage";

const MIN_WORDS = 5;
const MAX_WORDS = 20;

export type CreateResult = { id: string } | { error: "LIMIT" | "SITE_LIMIT" | "FORMAT" | "SIZE" | "NOT_CONFIGURED" | "BUSY" | "FAILED" };

export async function createArtifact(type: ArtifactType, wordIds: string[], regenerate = false, topicTag: string | null = null): Promise<CreateResult> {
  const user = await requireUser();
  if (type !== "MIND_MAP" && type !== "MIND_PALACE") return { error: "FAILED" };
  const ids = [...new Set((Array.isArray(wordIds) ? wordIds : []).map(String))];
  if (ids.length < MIN_WORDS || ids.length > MAX_WORDS) return { error: "SIZE" };

  // Only the user's own LEARNED words.
  const pool = await getLearnedPool(user.id, { wordIds: ids });
  if (pool.length !== ids.length) return { error: "SIZE" };

  const key = cacheKey(type, ids);
  const cached = await prisma.aiArtifact.findUnique({ where: { userId_cacheKey: { userId: user.id, cacheKey: key } } });
  if (cached && !regenerate) return { id: cached.id };

  if (!studioConfigured()) return { error: "NOT_CONFIGURED" };
  const reservation = await reserveAiUse(user.id, type);
  if (!reservation.ok) return { error: reservation.reason === "SITE" ? "SITE_LIMIT" : "LIMIT" };

  let payload: object;
  try {
    payload = type === "MIND_MAP" ? await studioMindMap(pool) : await studioPalace(pool);
  } catch (e) {
    console.error("[studio]", e);
    await releaseAiUse(reservation.id);
    return { error: e instanceof AiBusyError ? "BUSY" : e instanceof AiFormatError ? "FORMAT" : "FAILED" };
  }
  const saved = await prisma.aiArtifact.upsert({
    where: { userId_cacheKey: { userId: user.id, cacheKey: key } },
    create: { userId: user.id, type, cacheKey: key, wordIds: ids, topicTag, payload },
    update: { payload, createdAt: new Date() },
  });
  return { id: saved.id };
}
