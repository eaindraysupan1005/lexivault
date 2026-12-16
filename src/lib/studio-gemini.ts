import "server-only";
import { z } from "zod";
import { AiBusyError, AiFormatError } from "./ai-schema";

/**
 * Google Gemini API for the Studio's mind maps and memory palaces. Needs GEMINI_API_KEY (from Google AI Studio);
 * GEMINI_MODEL picks the model, the same setting the grammar check uses.
 * One key only: when Gemini says the key is at its limit, learners get a "try again later" message.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 120_000;

export function geminiKeySet(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

const GeminiResponseSchema = z.object({
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z.object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })).optional() }).optional(),
      }),
    )
    .optional(),
});

/** Turn a generateContent answer into the JSON the model wrote. Anything unusable is an AiFormatError. */
export function readGeminiJson(body: unknown): unknown {
  const parsed = GeminiResponseSchema.safeParse(body);
  if (!parsed.success) throw new AiFormatError("Gemini answer had an unexpected shape");
  const { promptFeedback, candidates } = parsed.data;
  if (promptFeedback?.blockReason) throw new AiFormatError(`Gemini blocked the request: ${promptFeedback.blockReason}`);
  const candidate = candidates?.[0];
  if (!candidate) throw new AiFormatError("Gemini returned no answer");
  if (candidate.finishReason === "MAX_TOKENS") throw new AiFormatError("AI output was truncated");
  if (candidate.finishReason && candidate.finishReason !== "STOP") throw new AiFormatError(`Gemini stopped early: ${candidate.finishReason}`);
  const text = (candidate.content?.parts ?? [])
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join("");
  try {
    return JSON.parse(text);
  } catch {
    throw new AiFormatError("AI output was not valid JSON");
  }
}

/** Ask Gemini for JSON that follows `schema`. Returns the raw JSON; the caller validates it. */
export async function geminiJson(system: string, prompt: string, schema: object, maxOutputTokens = 16_000): Promise<unknown> {
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY!.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  // 429: the key's rate or daily quota is used up. 503: the model is overloaded. Both pass with time.
  if (res.status === 429 || res.status === 503) throw new AiBusyError(`Gemini answered ${res.status}`);
  // Log only the status: the error body can echo the request.
  if (!res.ok) throw new Error(`Gemini answered ${res.status}`);
  return readGeminiJson(await res.json());
}
