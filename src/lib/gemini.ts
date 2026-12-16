import "server-only";
import { GRAMMAR_CHECK_PROMPT, parseGeminiGrammar, QUOTED_GRAMMAR_JSON_SCHEMA, type QuotedGrammar } from "./grammar";

/**
 * Google Gemini API, used only for the sentence grammar check. Needs GEMINI_API_KEY (from Google AI Studio).
 * GEMINI_MODEL picks the model; the default is a fast, low-cost Flash model.
 */
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export async function geminiGrammarCheck(sentence: string, timeoutMs: number): Promise<QuotedGrammar> {
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY!.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: GRAMMAR_CHECK_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: `<sentence>${sentence}</sentence>` }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: QUOTED_GRAMMAR_JSON_SCHEMA,
        maxOutputTokens: 2000,
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  // Log only the status: the error body can echo the request.
  if (!res.ok) throw new Error(`Gemini answered ${res.status}`);
  return parseGeminiGrammar(await res.json());
}
