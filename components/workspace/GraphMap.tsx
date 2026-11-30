"use client";

import { useMemo, useState } from "react";
import type { GraphEdge, GraphNode } from "@/lib/types";

const W = 360;
const H = 430;

function baseName(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] ?? path;
}

function layout(nodes: GraphNode[], edges: GraphEdge[]) {
  const sorted = [...nodes].sort(
    (left, right) => right.degree - left.degree || left.id.localeCompare(right.id)
  );
  const count = Math.max(1, sorted.length);
  const cx = W / 2;
  const cy = H / 2;
  const rx = W / 2 - 46;
  const ry = H / 2 - 38;
  const positions = new Map<string, { x: number; y: number; r: number }>();

  sorted.forEach((node, index) => {
    const spread = Math.sqrt((index + 0.5) / count);
    const angle = index * 2.399963229728653 - Math.PI / 2;
    positions.set(node.id, {
      x: cx + Math.cos(angle) * rx * spread,
      y: cy + Math.sin(angle) * ry * spread,
      r: 4 + Math.min(6, node.degree / 3)
    });
  });

  const links = edges.filter(
    (edge) => positions.has(edge.source) && positions.has(edge.target)
  );

  return { sorted, positions, links };
}

export function GraphMap({
  nodes,
  edges,
  activePath,
  onOpen
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  activePath?: string;
  onOpen: (path: string) => void;
}) {
  const { sorted, positions, links } = useMemo(() => layout(nodes, edges), [nodes, edges]);
  const [hover, setHover] = useState<string | null>(null);
  const hovered = hover ? positions.get(hover) : undefined;

  return (
    <>
      <div className="graph-wrap">
        <svg
          className="graph-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Import graph with ${nodes.length} files and ${edges.length} links`}
        >
          {links.map((edge) => {
            const from = positions.get(edge.source);
            const to = positions.get(edge.target);
            if (!from || !to) return null;
            const active =
              activePath === edge.source || activePath === edge.target || hover === edge.source;
            return (
              <line
                key={`${edge.source}->${edge.target}`}
                className="graph-edge"
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={active ? "#ff4a1f" : undefined}
                strokeOpacity={active ? 0.75 : 1}
              />
            );
          })}

          {sorted.map((node) => {
            const position = positions.get(node.id);
            if (!position) return null;
            const isActive = activePath === node.id;
            const isHover = hover === node.id;
            const label = baseName(node.id);
            const text =
              label.length > 17 ? `${label.slice(0, 16)}…` : label;
            const flip = position.x > W - 74;
            return (
              <g
                key={node.id}
                className={`graph-node${node.risks > 0 ? " risk" : ""}${
                  isActive ? " selected" : ""
                }`}
                onMouseEnter={() => setHover(node.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onOpen(node.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(node.id);
                  }
                }}
              >
                <circle cx={position.x} cy={position.y} r={position.r} />
                {(isHover || isActive) && (
                  <text
                    x={flip ? position.x - position.r - 4 : position.x + position.r + 4}
                    y={position.y + 3}
                    textAnchor={flip ? "end" : "start"}
                    fill={isActive || isHover ? "#eff0f1" : undefined}
                  >
                    {text}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="graph-tip">
          {hovered && hover ? hover : activePath ? activePath : "Hover a node · click to open"}
        </div>
      </div>

      <div className="graph-legend">
        <span>
          <i className="graph-dot" /> file
        </span>
        <span>
          <i className="graph-dot risk" /> has a finding
        </span>
        <span>{links.length} links</span>
      </div>
    </>
  );
}
