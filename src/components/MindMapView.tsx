"use client";
import "@xyflow/react/dist/style.css";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import { useMemo } from "react";
import type { MindMap } from "@/lib/ai-schema";
import { radialLayout } from "@/lib/mindmap-layout";

const STYLE: Record<MindMap["nodes"][number]["kind"], React.CSSProperties> = {
  theme: { background: "#22204f", color: "#fff", fontWeight: 700, borderRadius: 12, border: "none", padding: "10px 14px" },
  word: { background: "#ffe45c", color: "#22204f", fontWeight: 700, borderRadius: 10, border: "1px solid #22204f", fontSize: 15 },
  collocation: { background: "#fff", color: "#22204f", borderRadius: 8, border: "1px solid #dde1ec", fontStyle: "italic" },
  synonym: { background: "#e3f3ec", color: "#2e8b62", borderRadius: 999, border: "1px solid #2e8b62" },
};

export function MindMapView({ map }: { map: MindMap }) {
  const { nodes, edges } = useMemo(() => {
    const pos = radialLayout(map.nodes, map.edges);
    const nodes: Node[] = map.nodes.map((n) => ({
      id: n.id,
      position: { x: pos[n.id].x - 70, y: pos[n.id].y - 18 },
      data: { label: n.label },
      style: { width: 140, textAlign: "center", ...STYLE[n.kind] },
    }));
    const edges: Edge[] = map.edges.map((e, i) => ({ id: `e${i}`, source: e.source, target: e.target, label: e.label, style: { stroke: "#55537a" } }));
    return { nodes, edges };
  }, [map]);

  return (
    <div className="light h-[70vh] min-h-[420px] rounded-2xl border border-line bg-card">
      <ReactFlow nodes={nodes} edges={edges} fitView nodesConnectable={false} proOptions={{ hideAttribution: true }}>
        <Background gap={24} color="#dde1ec" />
        <Controls showInteractive={false} />
      </ReactFlow>
      <ul className="sr-only">
        {map.nodes.map((n) => (
          <li key={n.id}>
            {n.kind}: {n.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
