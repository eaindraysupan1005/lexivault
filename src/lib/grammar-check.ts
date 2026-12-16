import "server-only";
import { aiConfigured, claudeGrammarCheck } from "./ai";
import { issuesFromQuotes, parseLanguageTool, type GrammarReport } from "./grammar";
import { isLimited, LIMITS, recordHit, type Limit } from "./rate-limit";

/**
 * Real grammar checking for learner sentences.
 *
 * GRAMMAR_CHECKER picks the engine:
 * - "languagetool": a LanguageTool server at LANGUAGETOOL_URL (your own instance, or the paid API with
 *   LANGUAGETOOL_USERNAME + LANGUAGETOOL_API_KEY). Free to run yourself; no per-check cost.
 * - "claude": the Anthropic API (needs ANTHROPIC_API_KEY). Costs a small amount per check; capped per day by
 *   GRAMMAR_DAILY_LIMIT for the whole site.
 * - unset or "off": no grammar check (the sentence is saved after the existing checks only).
 *
 * A failed or slow check never blocks the learner: it reports "unavailable" and the sentence is saved as before.
 */

export type GrammarEngine = "languagetool" | "claude";
export type GrammarResult = { status: "checked"; report: GrammarReport } | { status: "unavailable" };

const TIMEOUT_MS = 6000;
const DEFAULT_GRAMMAR_DAILY_LIMIT = 1000;

export function grammarEngine(): GrammarEngine | null {
  const v = process.env.GRAMMAR_CHECKER?.trim().toLowerCase();
  if (v === "languagetool") return process.env.LANGUAGETOOL_URL ? "languagetool" : null;
  if (v === "claude") return aiConfigured() ? "claude" : null;
  return null;
}

/** Claude grammar checks allowed per 24 hours across the whole site: GRAMMAR_DAILY_LIMIT if a positive whole number, else 1000. */
export function grammarSiteLimit(): Limit {
  const n = Number(process.env.GRAMMAR_DAILY_LIMIT);
  return { max: Number.isInteger(n) && n > 0 ? n : DEFAULT_GRAMMAR_DAILY_LIMIT, windowMs: 24 * 60 * 60_000 };
}

async function languageTool(text: string): Promise<GrammarReport> {
  const body = new URLSearchParams({ text, language: process.env.LANGUAGETOOL_LANGUAGE || "en-GB" });
  if (process.env.LANGUAGETOOL_USERNAME && process.env.LANGUAGETOOL_API_KEY) {
    body.set("username", process.env.LANGUAGETOOL_USERNAME);
    body.set("apiKey", process.env.LANGUAGETOOL_API_KEY);
  }
  const res = await fetch(process.env.LANGUAGETOOL_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`LanguageTool answered ${res.status}`);
  return { text, issues: parseLanguageTool(await res.json(), text) };
}

async function claude(text: string): Promise<GrammarReport> {
  const result = await Promise.race([
    claudeGrammarCheck(text),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Grammar check timed out")), TIMEOUT_MS * 2)),
  ]);
  return { text, issues: issuesFromQuotes(result, text) };
}

/** Check one sentence for a signed-in user. `text` should be the trimmed sentence that will be saved. */
export async function checkGrammar(userId: string, text: string): Promise<GrammarResult> {
  const engine = grammarEngine();
  if (!engine || !text) return { status: "unavailable" };
  try {
    const userKey = `grammar:user:${userId}`;
    if (await isLimited(userKey, LIMITS.grammarUser)) return { status: "unavailable" };
    if (engine === "claude" && (await isLimited("grammar:site", grammarSiteLimit()))) return { status: "unavailable" };
    await recordHit(userKey);
    if (engine === "claude") await recordHit("grammar:site");
    const report = engine === "languagetool" ? await languageTool(text) : await claude(text);
    return { status: "checked", report };
  } catch (e) {
    console.error("[grammar]", e);
    return { status: "unavailable" };
  }
}
