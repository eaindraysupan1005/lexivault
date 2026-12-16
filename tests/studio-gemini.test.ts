import { afterEach, describe, expect, it, vi } from "vitest";
import { AiBusyError, AiFormatError, MIND_MAP_TOOL_SCHEMA } from "@/lib/ai-schema";
import { geminiJson, readGeminiJson } from "@/lib/studio-gemini";
import { studioEngine } from "@/lib/studio-ai";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const answer = (text: string, finishReason = "STOP") => ({ candidates: [{ finishReason, content: { parts: [{ text }] } }] });

describe("readGeminiJson", () => {
  it("returns the JSON the model wrote, skipping thought parts", () => {
    const body = { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "thinking", thought: true }, { text: '{"nodes":[]' }, { text: ',"edges":[]}' }] } }] };
    expect(readGeminiJson(body)).toEqual({ nodes: [], edges: [] });
  });

  it("treats a cut-off answer as unusable", () => {
    expect(() => readGeminiJson(answer('{"nodes":', "MAX_TOKENS"))).toThrow(AiFormatError);
  });

  it("treats a blocked or empty answer as unusable", () => {
    expect(() => readGeminiJson({ promptFeedback: { blockReason: "SAFETY" } })).toThrow(AiFormatError);
    expect(() => readGeminiJson({ candidates: [] })).toThrow(AiFormatError);
    expect(() => readGeminiJson(answer("not json"))).toThrow(AiFormatError);
    expect(() => readGeminiJson(answer("{}", "SAFETY"))).toThrow(AiFormatError);
  });
});

describe("geminiJson", () => {
  it("sends the key in a header and asks for JSON in the given schema", async () => {
    vi.stubEnv("GEMINI_API_KEY", " test-key ");
    vi.stubEnv("GEMINI_MODEL", "");
    const fetchMock = vi.fn(async () => Response.json(answer('{"nodes":[],"edges":[]}')));
    vi.stubGlobal("fetch", fetchMock);

    await expect(geminiJson("system", "prompt", MIND_MAP_TOOL_SCHEMA)).resolves.toEqual({ nodes: [], edges: [] });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent");
    expect(url).not.toContain("test-key");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    const body = JSON.parse(init.body as string);
    expect(body.systemInstruction.parts[0].text).toBe("system");
    expect(body.contents[0].parts[0].text).toBe("prompt");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema).toEqual(JSON.parse(JSON.stringify(MIND_MAP_TOOL_SCHEMA)));
  });

  it("uses GEMINI_MODEL when set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    vi.stubEnv("GEMINI_MODEL", "gemini-other");
    const fetchMock = vi.fn(async () => Response.json(answer("{}")));
    vi.stubGlobal("fetch", fetchMock);
    await geminiJson("s", "p", {});
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toContain("/models/gemini-other:generateContent");
  });

  it("reports a used-up limit or an overloaded model as busy", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    for (const status of [429, 503]) {
      vi.stubGlobal("fetch", vi.fn(async () => new Response("quota", { status })));
      await expect(geminiJson("s", "p", {})).rejects.toBeInstanceOf(AiBusyError);
    }
  });

  it("reports other errors as plain failures", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad key", { status: 403 })));
    await expect(geminiJson("s", "p", {})).rejects.toThrow("Gemini answered 403");
    await expect(geminiJson("s", "p", {})).rejects.not.toBeInstanceOf(AiBusyError);
  });
});

describe("studioEngine", () => {
  it("prefers Gemini when its key is set", () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("ANTHROPIC_API_KEY", "a");
    expect(studioEngine()).toBe("gemini");
  });

  it("falls back to Claude, then to off", () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "a");
    expect(studioEngine()).toBe("claude");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(studioEngine()).toBeNull();
  });
});
