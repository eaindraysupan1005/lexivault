import { describe, expect, it } from "vitest";
import { radialLayout } from "@/lib/mindmap-layout";

describe("radialLayout", () => {
  it("positions every node, themes nearer the centre than leaves", () => {
    const nodes = [
      { id: "t1", label: "Healthy eating", kind: "theme" as const },
      { id: "w1", label: "nutritious", kind: "word" as const },
      { id: "c1", label: "nutritious meal", kind: "collocation" as const },
      { id: "s1", label: "wholesome", kind: "synonym" as const },
      { id: "x", label: "orphan", kind: "word" as const },
    ];
    const edges = [
      { source: "t1", target: "w1" },
      { source: "w1", target: "c1" },
      { source: "s1", target: "w1" },
    ];
    const pos = radialLayout(nodes, edges);
    expect(Object.keys(pos).sort()).toEqual(["c1", "s1", "t1", "w1", "x"]);
    for (const p of Object.values(pos)) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
    const r = (id: string) => Math.hypot(pos[id].x, pos[id].y);
    expect(r("t1")).toBeLessThan(r("w1"));
    expect(r("w1")).toBeLessThan(r("c1"));
  });

  it("handles cycles without looping forever", () => {
    const nodes = [
      { id: "a", label: "a", kind: "theme" as const },
      { id: "b", label: "b", kind: "word" as const },
    ];
    const pos = radialLayout(nodes, [
      { source: "a", target: "b" },
      { source: "b", target: "a" },
    ]);
    expect(Object.keys(pos)).toHaveLength(2);
  });
});
