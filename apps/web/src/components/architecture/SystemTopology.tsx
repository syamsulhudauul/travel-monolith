"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, FolderCode, Layers } from "lucide-react";
import {
  TOPOLOGY_EDGES,
  TOPOLOGY_LAYERS,
  TOPOLOGY_NODES,
  type TopologyLayer,
  type TopologyNode,
} from "@/lib/architecture-data";

const LAYER_COLORS: Record<
  TopologyLayer,
  { badge: string; border: string; fill: string }
> = {
  Frontend: {
    badge: "bg-red-50 text-[#BF0000] border-red-200",
    border: "#BF0000",
    fill: "#FEF2F2",
  },
  Monolith: {
    badge: "bg-indigo-50 text-[#312E81] border-indigo-200",
    border: "#312E81",
    fill: "#EEF2FF",
  },
  "Data & Cache": {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    border: "#059669",
    fill: "#ECFDF5",
  },
  "Messaging & Edge": {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    border: "#D97706",
    fill: "#FFFBEB",
  },
  Observability: {
    badge: "bg-zinc-100 text-[#171717] border-zinc-300",
    border: "#52525B",
    fill: "#F4F4F5",
  },
};

export function SystemTopology() {
  const [selectedLayer, setSelectedLayer] = useState<TopologyLayer | "All">(
    "All",
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>("monolith");

  const visibleNodeIds = useMemo(() => {
    if (selectedLayer === "All") {
      return new Set(TOPOLOGY_NODES.map((n) => n.id));
    }
    return new Set(
      TOPOLOGY_NODES.filter((n) => n.layer === selectedLayer).map((n) => n.id),
    );
  }, [selectedLayer]);

  const selectedNode: TopologyNode =
    TOPOLOGY_NODES.find((n) => n.id === selectedNodeId) ?? TOPOLOGY_NODES[0];

  const nodeById = useMemo(
    () => new Map(TOPOLOGY_NODES.map((n) => [n.id, n])),
    [],
  );

  return (
    <div className="space-y-6">
      {/* Layer Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
          <Layers className="h-3.5 w-3.5" />
          Filter Layer:
        </span>
        <button
          type="button"
          onClick={() => setSelectedLayer("All")}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            selectedLayer === "All"
              ? "border-[#171717] bg-[#171717] text-white"
              : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
          }`}
        >
          All ({TOPOLOGY_NODES.length})
        </button>
        {TOPOLOGY_LAYERS.map((layer) => (
          <button
            key={layer}
            type="button"
            onClick={() => setSelectedLayer(layer)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              selectedLayer === layer
                ? "border-[#BF0000] bg-[#BF0000] text-white"
                : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
            }`}
          >
            {layer}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive SVG Topology */}
        <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-2xs lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#171717]">
              Runtime System Topology
            </h2>
            <span className="text-xs text-[#71717A]">
              Click any node to inspect contracts &amp; failure modes
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-2">
            <svg
              viewBox="0 0 1160 320"
              className="h-auto min-w-[680px] w-full"
              role="img"
              aria-label="TabiTravel interactive system topology diagram"
            >
              <defs>
                <marker
                  id="arch-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#71717A" />
                </marker>
              </defs>

              {/* Edges */}
              {TOPOLOGY_EDGES.map((edge) => {
                const from = nodeById.get(edge.from);
                const to = nodeById.get(edge.to);
                if (!from || !to) return null;
                const x1 = from.x + 80;
                const y1 = from.y + 28;
                const x2 = to.x + 80;
                const y2 = to.y + 28;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                const highlighted =
                  edge.from === selectedNodeId || edge.to === selectedNodeId;
                const dimmed =
                  !visibleNodeIds.has(edge.from) && !visibleNodeIds.has(edge.to);

                return (
                  <g
                    key={`${edge.from}-${edge.to}`}
                    opacity={dimmed ? 0.18 : 1}
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={highlighted ? "#BF0000" : "#A1A1AA"}
                      strokeWidth={highlighted ? 2.2 : 1.4}
                      strokeDasharray={
                        edge.protocol === "Kafka" ? "5 3" : undefined
                      }
                      markerEnd="url(#arch-arrow)"
                    />
                    <rect
                      x={midX - 50}
                      y={midY - 9}
                      width="100"
                      height="16"
                      rx="4"
                      fill="#FAF9F7"
                      stroke="#E5E2DC"
                    />
                    <text
                      x={midX}
                      y={midY + 2}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="600"
                      fill={highlighted ? "#BF0000" : "#52525B"}
                    >
                      {edge.protocol}
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {TOPOLOGY_NODES.map((node) => {
                const isSelected = node.id === selectedNodeId;
                const isVisible = visibleNodeIds.has(node.id);
                const palette = LAYER_COLORS[node.layer];

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    opacity={isVisible ? 1 : 0.25}
                    onClick={() => setSelectedNodeId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedNodeId(node.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect ${node.name}`}
                    aria-pressed={isSelected}
                    className="cursor-pointer focus:outline-none"
                  >
                    <rect
                      width="160"
                      height="56"
                      rx="10"
                      fill={isSelected ? palette.fill : "#FFFFFF"}
                      stroke={isSelected ? "#BF0000" : palette.border}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x="10"
                      y="22"
                      fontSize="11.5"
                      fontWeight="700"
                      fill="#171717"
                    >
                      {node.shortLabel}
                    </text>
                    <text
                      x="10"
                      y="38"
                      fontSize="9.5"
                      fontWeight="500"
                      fill="#52525B"
                    >
                      {node.layer} · {node.port}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Rich Detail Inspector Card */}
        <div
          className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-2xs lg:col-span-5"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${LAYER_COLORS[selectedNode.layer].badge}`}
            >
              {selectedNode.layer}
            </span>
            <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 font-mono text-xs text-[#52525B]">
              {selectedNode.port}
            </span>
          </div>

          <h3 className="mt-3 text-xl font-bold text-[#171717]">
            {selectedNode.name}
          </h3>
          <p className="mt-1 font-mono text-xs text-[#312E81]">
            {selectedNode.tech}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
            {selectedNode.role}
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <FolderCode className="h-3.5 w-3.5 text-[#BF0000]" />
                Source Paths
              </h4>
              <ul className="mt-1.5 space-y-1">
                {selectedNode.sourcePaths.map((p) => (
                  <li
                    key={p}
                    className="rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#171717]"
                  >
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Failure Modes &amp; Safeguards
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#52525B]">
                {selectedNode.failureModes.map((fm) => (
                  <li key={fm}>{fm}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <BarChart3 className="h-3.5 w-3.5 text-emerald-600" />
                Key Metrics &amp; Verification
              </h4>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selectedNode.metrics.map((m) => (
                  <span
                    key={m}
                    className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#171717]"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
