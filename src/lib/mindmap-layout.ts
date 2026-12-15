type N = { id: string; kind: "theme" | "word" | "collocation" | "synonym" };
type E = { source: string; target: string };

const RADII = [0, 190, 380, 540, 680];
const KIND_DEPTH: Record<N["kind"], number> = { theme: 1, word: 2, collocation: 3, synonym: 3 };

/** Radial tree layout: themes on the inner ring, words around their theme, collocations/synonyms outside. */
export function radialLayout(nodes: N[], edges: E[]): Record<string, { x: number; y: number }> {
  const ids = new Set(nodes.map((n) => n.id));
  const kind = new Map(nodes.map((n) => [n.id, n.kind]));
  const adj = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (!ids.has(e.source) || !ids.has(e.target) || e.source === e.target) continue;
    adj.get(e.source)!.push(e.target);
    adj.get(e.target)!.push(e.source);
  }

  // BFS tree from a virtual root; prefer attaching children to nodes of a shallower kind.
  const ROOT = "__root__";
  const children = new Map<string, string[]>([[ROOT, []]]);
  const depth = new Map<string, number>([[ROOT, 0]]);
  const roots = nodes.filter((n) => n.kind === "theme").map((n) => n.id);
  const queue: string[] = [];
  const visit = (id: string, parent: string) => {
    depth.set(id, depth.get(parent)! + 1);
    children.get(parent)!.push(id);
    children.set(id, []);
    queue.push(id);
  };
  for (const r of roots) visit(r, ROOT);
  const drain = () => {
    while (queue.length) {
      const cur = queue.shift()!;
      const next = adj
        .get(cur)!
        .filter((n) => !depth.has(n))
        .sort((a, b) => KIND_DEPTH[kind.get(a)!] - KIND_DEPTH[kind.get(b)!]);
      for (const n of next) if (!depth.has(n)) visit(n, cur);
    }
  };
  drain();
  // Anything unreachable hangs off the root, ordered by kind.
  for (const n of [...nodes].sort((a, b) => KIND_DEPTH[a.kind] - KIND_DEPTH[b.kind])) {
    if (!depth.has(n.id)) {
      visit(n.id, ROOT);
      drain();
    }
  }

  const leaves = new Map<string, number>();
  const countLeaves = (id: string): number => {
    const kids = children.get(id) ?? [];
    const c = kids.length === 0 ? 1 : kids.reduce((s, k) => s + countLeaves(k), 0);
    leaves.set(id, c);
    return c;
  };
  countLeaves(ROOT);

  const pos: Record<string, { x: number; y: number }> = {};
  const place = (id: string, start: number, end: number) => {
    const d = depth.get(id)!;
    if (id !== ROOT) {
      const a = (start + end) / 2;
      const r = RADII[Math.min(d, RADII.length - 1)];
      pos[id] = { x: Math.round(r * Math.cos(a)), y: Math.round(r * Math.sin(a)) };
    }
    let cursor = start;
    const total = leaves.get(id)!;
    for (const k of children.get(id) ?? []) {
      const span = ((end - start) * leaves.get(k)!) / total;
      place(k, cursor, cursor + span);
      cursor += span;
    }
  };
  place(ROOT, -Math.PI / 2, (3 * Math.PI) / 2);
  return pos;
}
