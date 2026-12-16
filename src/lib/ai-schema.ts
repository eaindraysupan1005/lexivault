import { createHash } from "node:crypto";
import { z } from "zod";

export type ArtifactType = "MIND_MAP" | "MIND_PALACE";

export class AiFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiFormatError";
  }
}

/** The AI service is at its rate or quota limit (or overloaded) right now. Nothing was generated; try again later. */
export class AiBusyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiBusyError";
  }
}

export const MindMapSchema = z.object({
  nodes: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum(["theme", "word", "collocation", "synonym"]),
      }),
    )
    .min(1),
  edges: z.array(z.object({ source: z.string(), target: z.string(), label: z.string().optional() })).default([]),
});
export type MindMap = z.infer<typeof MindMapSchema>;

export const PalaceSchema = z.object({
  title: z.string().optional(),
  rooms: z
    .array(
      z.object({
        name: z.string().min(1),
        mood: z.enum(["bright", "gloomy", "calm"]),
        description: z.string(),
        stations: z.array(z.object({ wordId: z.string(), object: z.string(), story: z.string() })).min(1),
      }),
    )
    .min(1),
});
export type Palace = z.infer<typeof PalaceSchema>;

export function cacheKey(type: ArtifactType, wordIds: string[]): string {
  return createHash("sha256")
    .update(type + ":" + [...wordIds].sort().join(","))
    .digest("hex");
}

/** A response cut off by the token limit is incomplete, so treat it as unusable output. */
export function assertCompleteStop(stopReason: string | null | undefined): void {
  if (stopReason === "max_tokens") throw new AiFormatError("AI output was truncated");
}

function coerce(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    throw new AiFormatError("AI output was not valid JSON");
  }
}

export function parseMindMap(raw: unknown): MindMap {
  const r = MindMapSchema.safeParse(coerce(raw));
  if (!r.success) throw new AiFormatError("Mind map failed validation: " + r.error.message);
  const ids = new Set(r.data.nodes.map((n) => n.id));
  return { nodes: r.data.nodes, edges: r.data.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
}

export function parsePalace(raw: unknown, allowedIds: string[]): Palace {
  const r = PalaceSchema.safeParse(coerce(raw));
  if (!r.success) throw new AiFormatError("Palace failed validation: " + r.error.message);
  const allowed = new Set(allowedIds);
  for (const room of r.data.rooms)
    for (const s of room.stations)
      if (!allowed.has(s.wordId)) throw new AiFormatError(`Palace references unknown word ${s.wordId}`);
  return r.data;
}

/** JSON schema used as the forced tool input for the model. */
export const MIND_MAP_TOOL_SCHEMA = {
  type: "object",
  properties: {
    nodes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: { type: "string" },
          kind: { type: "string", enum: ["theme", "word", "collocation", "synonym"] },
        },
        required: ["id", "label", "kind"],
      },
    },
    edges: {
      type: "array",
      items: {
        type: "object",
        properties: { source: { type: "string" }, target: { type: "string" }, label: { type: "string" } },
        required: ["source", "target"],
      },
    },
  },
  required: ["nodes", "edges"],
} as const;

export const PALACE_TOOL_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    rooms: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          mood: { type: "string", enum: ["bright", "gloomy", "calm"] },
          description: { type: "string" },
          stations: {
            type: "array",
            items: {
              type: "object",
              properties: { wordId: { type: "string" }, object: { type: "string" }, story: { type: "string" } },
              required: ["wordId", "object", "story"],
            },
          },
        },
        required: ["name", "mood", "description", "stations"],
      },
    },
  },
  required: ["rooms"],
} as const;
