"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BarChart3, FolderCode, Layers } from "lucide-react";
import { DiagramToolbar } from "@/components/architecture/DiagramToolbar";
import {
  TOPOLOGY_EDGES,
  TOPOLOGY_LAYERS,
  TOPOLOGY_NODES,
  type TopologyLayer,
  type TopologyNode,
} from "@/lib/architecture-data";

const NODE_WIDTH = 196;
const NODE_HEIGHT = 68;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 1.75;
const ZOOM_STEP = 0.25;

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

function getNodePosition(node: TopologyNode): { x: number; y: number } {
  return {
    x: node.id === "provider" ? 1010 : node.x,
    y: node.y,
  };
}

export function SystemTopology() {
  const [selectedLayer, setSelectedLayer] = useState<TopologyLayer | "All">(
    "All",
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>("monolith");
  const [zoom, setZoom] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen]);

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

  const svgWidthPct = `${Math.round(zoom * 100)}%`;
  const svgMinWidthPx = Math.round(760 * zoom);

  return (
    <div className="min-w-0 space-y-6">
      {/* Layer Filter Pills */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
          <Layers className="h-3.5 w-3.5 shrink-0" />
          Filter Layer:
        </span>
        <button
          type="button"
          onClick={() => setSelectedLayer("All")}
          className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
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
            className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              selectedLayer === layer
                ? "border-[#BF0000] bg-[#BF0000] text-white"
                : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
            }`}
          >
            {layer}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)]">
        {/* Interactive SVG Topology */}
        <div
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex min-w-0 flex-col bg-white p-4 sm:p-6"
              : "min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-2xs"
          }
        >
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#171717]">
                Runtime System Topology
              </h2>
              <p className="text-xs text-[#71717A]">
                Click any node to inspect contracts &amp; failure modes
              </p>
            </div>

            <DiagramToolbar
              zoom={zoom}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              isFullscreen={isFullscreen}
              onZoomOut={() =>
                setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))
              }
              onZoomReset={() => setZoom(1)}
              onZoomIn={() =>
                setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))
              }
              onToggleFullscreen={() => setIsFullscreen((fs) => !fs)}
              diagramLabel="System Topology"
            />
          </div>

          <div
            className={`min-w-0 overflow-auto rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-2 ${
              isFullscreen ? "min-h-0 flex-1" : ""
            }`}
          >
            <svg
              viewBox="0 0 1240 360"
              style={{ width: svgWidthPct, minWidth: `${svgMinWidthPx}px` }}
              className="h-auto block"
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
                {TOPOLOGY_NODES.map((node) => (
                  <clipPath key={`clip-${node.id}`} id={`topo-clip-${node.id}`}>
                    <rect
                      x="8"
                      y="6"
                      width={NODE_WIDTH - 16}
                      height={NODE_HEIGHT - 12}
                      rx="6"
                    />
                  </clipPath>
                ))}
              </defs>

              {/* Edges */}
              {TOPOLOGY_EDGES.map((edge) => {
                const fromNode = nodeById.get(edge.from);
                const toNode = nodeById.get(edge.to);
                if (!fromNode || !toNode) return null;
                const fromPos = getNodePosition(fromNode);
                const toPos = getNodePosition(toNode);
                const x1 = fromPos.x + NODE_WIDTH / 2;
                const y1 = fromPos.y + NODE_HEIGHT / 2;
                const x2 = toPos.x + NODE_WIDTH / 2;
                const y2 = toPos.y + NODE_HEIGHT / 2;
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
                      x={midX - 52}
                      y={midY - 9}
                      width="104"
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
                const pos = getNodePosition(node);

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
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
                    <title>{`${node.name} (${node.layer} · ${node.port})`}</title>
                    <rect
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx="10"
                      fill={isSelected ? palette.fill : "#FFFFFF"}
                      stroke={isSelected ? "#BF0000" : palette.border}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <g clipPath={`url(#topo-clip-${node.id})`}>
                      <text
                        x="12"
                        y="22"
                        fontSize="11.5"
                        fontWeight="700"
                        fill="#171717"
                      >
                        {node.shortLabel}
                      </text>
                      <text
                        x="12"
                        y="39"
                        fontSize="9.5"
                        fontWeight="600"
                        fill="#52525B"
                      >
                        {node.layer}
                      </text>
                      <text
                        x="12"
                        y="54"
                        fontSize="9"
                        fontFamily="monospace"
                        fill="#71717A"
                      >
                        {node.port}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Rich Detail Inspector Card */}
        <div
          className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6"
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${LAYER_COLORS[selectedNode.layer].badge}`}
            >
              {selectedNode.layer}
            </span>
            <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 font-mono text-xs text-[#52525B]">
              {selectedNode.port}
            </span>
          </div>

          <h3 className="mt-3 break-words text-xl font-bold text-[#171717]">
            {selectedNode.name}
          </h3>
          <p className="mt-1 break-words font-mono text-xs text-[#312E81]">
            {selectedNode.tech}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
            {selectedNode.role}
          </p>

          <div className="mt-5 min-w-0 space-y-4">
            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <FolderCode className="h-3.5 w-3.5 shrink-0 text-[#BF0000]" />
                Source Paths
              </h4>
              <ul className="mt-1.5 space-y-1">
                {selectedNode.sourcePaths.map((p) => (
                  <li
                    key={p}
                    className="break-all rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#171717]"
                  >
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Failure Modes &amp; Safeguards
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#52525B]">
                {selectedNode.failureModes.map((fm) => (
                  <li key={fm} className="break-words">
                    {fm}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <BarChart3 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Key Metrics &amp; Verification
              </h4>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selectedNode.metrics.map((m) => (
                  <span
                    key={m}
                    className="break-words rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#171717]"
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
