import { afterEach, describe, expect, it, vi } from "vitest";
import { geminiGrammarCheck } from "@/lib/gemini";
import { grammarEngine } from "@/lib/grammar-check";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("geminiGrammarCheck", () => {
  it("sends the key in a header, asks for JSON and reads the answer", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "");
    const issues = [{ wrong: "has went", fix: "went", explanation: "Use the past simple.", kind: "grammar" }];
    const fetchMock = vi.fn(async () =>
      Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ issues }) }] } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(geminiGrammarCheck("I has went home.", 1000)).resolves.toEqual({ issues });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent");
    expect(url).not.toContain("test-key");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    const body = JSON.parse(init.body as string);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.contents[0].parts[0].text).toBe("<sentence>I has went home.</sentence>");
  });

  it("throws on an error status so the check fails open", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota", { status: 429 })));
    await expect(geminiGrammarCheck("Hello.", 1000)).rejects.toThrow("Gemini answered 429");
  });
});

describe("grammarEngine", () => {
  it("uses Gemini by default when a Gemini key is set", () => {
    vi.stubEnv("GRAMMAR_CHECKER", "");
    vi.stubEnv("GEMINI_API_KEY", "k");
    expect(grammarEngine()).toBe("gemini");
  });

  it("is off with no key, or when turned off", () => {
    vi.stubEnv("GRAMMAR_CHECKER", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(grammarEngine()).toBeNull();
    vi.stubEnv("GEMINI_API_KEY", "k");
    vi.stubEnv("GRAMMAR_CHECKER", "off");
    expect(grammarEngine()).toBeNull();
  });
});
