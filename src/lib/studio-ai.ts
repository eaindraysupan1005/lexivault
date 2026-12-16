import "server-only";
import { aiConfigured, generateMindMap as claudeMindMap, generatePalace as claudePalace, mindMapPrompt, palacePrompt, STUDIO_SYSTEM } from "./ai";
import { MIND_MAP_TOOL_SCHEMA, PALACE_TOOL_SCHEMA, parseMindMap, parsePalace, type MindMap, type Palace } from "./ai-schema";
import { geminiJson, geminiKeySet } from "./studio-gemini";
import type { PoolItem } from "./quiz";

/** Which service makes the Studio's mind maps and palaces: Gemini whenever GEMINI_API_KEY is set, else Claude. */
export function studioEngine(): "gemini" | "claude" | null {
  if (geminiKeySet()) return "gemini";
  if (aiConfigured()) return "claude";
  return null;
}

export function studioConfigured(): boolean {
  return studioEngine() !== null;
}

export async function studioMindMap(items: PoolItem[]): Promise<MindMap> {
  if (studioEngine() !== "gemini") return claudeMindMap(items);
  return parseMindMap(await geminiJson(STUDIO_SYSTEM, mindMapPrompt(items), MIND_MAP_TOOL_SCHEMA));
}

export async function studioPalace(items: (PoolItem & { sentiment: string | null })[]): Promise<Palace> {
  if (studioEngine() !== "gemini") return claudePalace(items);
  return parsePalace(
    await geminiJson(STUDIO_SYSTEM, palacePrompt(items), PALACE_TOOL_SCHEMA),
    items.map((i) => i.wordId),
  );
}
