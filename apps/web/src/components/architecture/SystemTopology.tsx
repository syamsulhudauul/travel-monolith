"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, BarChart3, FolderCode, Layers } from "lucide-react";
import { DiagramToolbar } from "@/components/architecture/DiagramToolbar";
import {
  TOPOLOGY_EDGES,
  TOPOLOGY_LAYERS,
  TOPOLOGY_NODES,
  type TopologyEdge,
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
  { badge: string; accent: string }
> = {
  Frontend: {
    badge: "bg-red-50 text-[#BF0000] border-red-200",
    accent: "#BF0000",
  },
  Monolith: {
    badge: "bg-indigo-50 text-[#4338CA] border-indigo-200",
    accent: "#4338CA",
  },
  "Data & Cache": {
    badge: "bg-teal-50 text-[#0F766E] border-teal-200",
    accent: "#0F766E",
  },
  "Messaging & Edge": {
    badge: "bg-amber-50 text-[#B45309] border-amber-200",
    accent: "#B45309",
  },
  Observability: {
    badge: "bg-slate-100 text-[#334155] border-slate-300",
    accent: "#334155",
  },
};

const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  nextjs: { x: 60, y: 120 },
  observability: { x: 60, y: 235 },
  redis: { x: 310, y: 25 },
  monolith: { x: 310, y: 120 },
  postgres: { x: 560, y: 45 },
  "outbox-relay": { x: 560, y: 195 },
  "go-worker": { x: 805, y: 70 },
  redpanda: { x: 805, y: 195 },
  provider: { x: 1050, y: 70 },
};

function getNodePosition(node: TopologyNode): { x: number; y: number } {
  return NODE_POSITIONS[node.id] ?? { x: node.x, y: node.y };
}

interface RoutedEdgeGeometry {
  d: string;
  chipX: number;
  chipY: number;
  isAsync: boolean;
}

function getEdgeGeometry(
  edge: TopologyEdge,
  fromPos: { x: number; y: number },
  toPos: { x: number; y: number },
): RoutedEdgeGeometry {
  const key = `${edge.from}->${edge.to}`;
  const isAsync =
    edge.protocol === "Kafka" || edge.from === "observability";

  switch (key) {
    case "nextjs->monolith": {
      const x1 = fromPos.x + NODE_WIDTH;
      const y1 = fromPos.y + NODE_HEIGHT / 2;
      const x2 = toPos.x;
      const y2 = toPos.y + NODE_HEIGHT / 2;
      return {
        d: `M ${x1} ${y1} L ${x2} ${y2}`,
        chipX: (x1 + x2) / 2,
        chipY: y1 - 18,
        isAsync,
      };
    }
    case "monolith->redis": {
      const x = fromPos.x + NODE_WIDTH / 2;
      const y1 = fromPos.y;
      const y2 = toPos.y + NODE_HEIGHT;
      return {
        d: `M ${x} ${y1} L ${x} ${y2}`,
        chipX: x + 36,
        chipY: (y1 + y2) / 2,
        isAsync,
      };
    }
    case "monolith->postgres": {
      const x1 = fromPos.x + NODE_WIDTH;
      const y1 = fromPos.y + 22;
      const x2 = toPos.x;
      const y2 = toPos.y + NODE_HEIGHT / 2;
      const cx = (x1 + x2) / 2;
      return {
        d: `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`,
        chipX: cx,
        chipY: (y1 + y2) / 2,
        isAsync,
      };
    }
    case "postgres->outbox-relay": {
      const x = fromPos.x + NODE_WIDTH / 2;
      const y1 = fromPos.y + NODE_HEIGHT;
      const y2 = toPos.y;
      return {
        d: `M ${x} ${y1} L ${x} ${y2}`,
        chipX: x,
        chipY: (y1 + y2) / 2,
        isAsync,
      };
    }
    case "outbox-relay->redpanda": {
      const x1 = fromPos.x + NODE_WIDTH;
      const y = fromPos.y + NODE_HEIGHT / 2;
      const x2 = toPos.x;
      return {
        d: `M ${x1} ${y} L ${x2} ${y}`,
        chipX: (x1 + x2) / 2,
        chipY: y + 22,
        isAsync,
      };
    }
    case "redpanda->go-worker": {
      const x = fromPos.x + NODE_WIDTH / 2;
      const y1 = fromPos.y;
      const y2 = toPos.y + NODE_HEIGHT;
      return {
        d: `M ${x} ${y1} L ${x} ${y2}`,
        chipX: x,
        chipY: (y1 + y2) / 2,
        isAsync,
      };
    }
    case "go-worker->postgres": {
      const x1 = fromPos.x;
      const y1 = fromPos.y + 22;
      const x2 = toPos.x + NODE_WIDTH;
      const y2 = toPos.y + NODE_HEIGHT / 2;
      const cx = (x1 + x2) / 2;
      return {
        d: `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`,
        chipX: cx,
        chipY: y2 - 22,
        isAsync,
      };
    }
    case "go-worker->provider": {
      const x1 = fromPos.x + NODE_WIDTH;
      const y = fromPos.y + NODE_HEIGHT / 2;
      const x2 = toPos.x;
      return {
        d: `M ${x1} ${y} L ${x2} ${y}`,
        chipX: (x1 + x2) / 2,
        chipY: fromPos.y - 16,
        isAsync,
      };
    }
    case "observability->monolith": {
      const x1 = fromPos.x + NODE_WIDTH;
      const y1 = fromPos.y + NODE_HEIGHT / 2;
      const x2 = toPos.x + 78;
      const y2 = toPos.y + NODE_HEIGHT;
      const r = 12;
      return {
        d: `M ${x1} ${y1} L ${x2 - r} ${y1} Q ${x2} ${y1}, ${x2} ${y1 - r} L ${x2} ${y2}`,
        chipX: (x1 + x2) / 2,
        chipY: y1,
        isAsync,
      };
    }
    default: {
      const x1 = fromPos.x + NODE_WIDTH;
      const y1 = fromPos.y + NODE_HEIGHT / 2;
      const x2 = toPos.x;
      const y2 = toPos.y + NODE_HEIGHT / 2;
      const cx = (x1 + x2) / 2;
      return {
        d: `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`,
        chipX: cx,
        chipY: (y1 + y2) / 2,
        isAsync,
      };
    }
  }
}

export function SystemTopology() {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");

  const [selectedLayer, setSelectedLayer] = useState<TopologyLayer | "All">(
    "All",
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>("monolith");
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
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

  const activeFocusId = hoveredNodeId ?? selectedNodeId;

  const neighborIds = useMemo(() => {
    const neighbors = new Set<string>();
    for (const edge of TOPOLOGY_EDGES) {
      if (edge.from === activeFocusId) neighbors.add(edge.to);
      if (edge.to === activeFocusId) neighbors.add(edge.from);
    }
    return neighbors;
  }, [activeFocusId]);

  const selectedNode: TopologyNode =
    TOPOLOGY_NODES.find((n) => n.id === selectedNodeId) ?? TOPOLOGY_NODES[0];

  const nodeById = useMemo(
    () => new Map(TOPOLOGY_NODES.map((n) => [n.id, n])),
    [],
  );

  const svgWidthPct = `${Math.round(zoom * 100)}%`;
  const svgMinWidthPx = Math.round(760 * zoom);

  const arrowId = `topo-${uid}-arrow`;
  const arrowActiveId = `topo-${uid}-arrow-active`;
  const shadowId = `topo-${uid}-shadow`;

  return (
    <div className="min-w-0 space-y-6">
      {/* Layer Filter Pills */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
          <Layers className="h-3.5 w-3.5 shrink-0" />
          Filter Layer:
        </span>
        <button
          type="button"
          onClick={() => setSelectedLayer("All")}
          className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            selectedLayer === "All"
              ? "border-[#0F172A] bg-[#0F172A] text-white"
              : "border-[#D6D1C7] bg-white text-[#475569] hover:text-[#0F172A]"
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
                : "border-[#D6D1C7] bg-white text-[#475569] hover:text-[#0F172A]"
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
              : "min-w-0 rounded-2xl border border-[#D6D1C7] bg-white p-4 shadow-2xs"
          }
        >
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Runtime System Topology
              </h2>
              <p className="text-xs text-[#475569]">
                Click or hover any node to highlight edge routes &amp; inspect contracts
              </p>
            </div>

            <DiagramToolbar
              zoom={zoom}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              isFullscreen={isFullscreen}
              onZoomOut={() =>
                setZoom((z) =>
                  Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))),
                )
              }
              onZoomReset={() => setZoom(1)}
              onZoomIn={() =>
                setZoom((z) =>
                  Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))),
                )
              }
              onToggleFullscreen={() => setIsFullscreen((fs) => !fs)}
              diagramLabel="System Topology"
            />
          </div>

          <div
            className={`min-w-0 overflow-auto rounded-xl border border-[#D6D1C7] p-2 ${
              isFullscreen ? "min-h-0 flex-1" : ""
            }`}
            style={{
              backgroundColor: "#F2EFE9",
              backgroundImage:
                "radial-gradient(#C8C2B8 1.15px, transparent 1.15px)",
              backgroundSize: "18px 18px",
            }}
          >
            <svg
              viewBox="0 0 1280 350"
              style={{ width: svgWidthPct, minWidth: `${svgMinWidthPx}px` }}
              className="block h-auto"
              role="img"
              aria-label="TabiTravel interactive system topology diagram"
            >
              <defs>
                <filter
                  id={shadowId}
                  x="-10%"
                  y="-12%"
                  width="120%"
                  height="130%"
                >
                  <feDropShadow
                    dx="0"
                    dy="2"
                    stdDeviation="3"
                    floodColor="#0F172A"
                    floodOpacity="0.09"
                  />
                </filter>

                <marker
                  id={arrowId}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 z" fill="#64748B" />
                </marker>

                <marker
                  id={arrowActiveId}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 z" fill="#BF0000" />
                </marker>

                {TOPOLOGY_NODES.map((node) => (
                  <React.Fragment key={`clips-${node.id}`}>
                    <clipPath id={`topo-${uid}-card-clip-${node.id}`}>
                      <rect
                        x="0"
                        y="0"
                        width={NODE_WIDTH}
                        height={NODE_HEIGHT}
                        rx="10"
                      />
                    </clipPath>
                    <clipPath id={`topo-${uid}-text-clip-${node.id}`}>
                      <rect
                        x="12"
                        y="6"
                        width={NODE_WIDTH - 20}
                        height={NODE_HEIGHT - 12}
                        rx="4"
                      />
                    </clipPath>
                  </React.Fragment>
                ))}
              </defs>

              {/* Routed Edge Paths (rendered before nodes so cards sit cleanly on top) */}
              <g data-layer="topology-edges">
                {TOPOLOGY_EDGES.map((edge) => {
                  const fromNode = nodeById.get(edge.from);
                  const toNode = nodeById.get(edge.to);
                  if (!fromNode || !toNode) return null;

                  const fromPos = getNodePosition(fromNode);
                  const toPos = getNodePosition(toNode);
                  const geom = getEdgeGeometry(edge, fromPos, toPos);

                  const highlighted =
                    edge.from === activeFocusId || edge.to === activeFocusId;
                  const layerDimmed =
                    !visibleNodeIds.has(edge.from) &&
                    !visibleNodeIds.has(edge.to);
                  const focusDimmed = !highlighted && Boolean(activeFocusId);
                  const edgeOpacity = layerDimmed
                    ? 0.15
                    : focusDimmed
                      ? 0.34
                      : 1;

                  const chipWidth = Math.max(46, edge.protocol.length * 6.4 + 16);

                  return (
                    <g
                      key={`${edge.from}-${edge.to}`}
                      opacity={edgeOpacity}
                      style={{ transition: "opacity 150ms ease" }}
                    >
                      <path
                        d={geom.d}
                        fill="none"
                        stroke={highlighted ? "#BF0000" : "#64748B"}
                        strokeWidth={highlighted ? 2.6 : 1.9}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={geom.isAsync ? "6 4" : undefined}
                        markerEnd={`url(#${highlighted ? arrowActiveId : arrowId})`}
                      />
                      <rect
                        x={geom.chipX - chipWidth / 2}
                        y={geom.chipY - 9}
                        width={chipWidth}
                        height="18"
                        rx="9"
                        fill="#FFFFFF"
                        stroke={highlighted ? "#FCA5A5" : "#CBD5E1"}
                        strokeWidth="1"
                      />
                      <text
                        x={geom.chipX}
                        y={geom.chipY + 3.2}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fill={highlighted ? "#BF0000" : "#334155"}
                      >
                        {edge.protocol}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Node Cards */}
              <g data-layer="topology-nodes">
                {TOPOLOGY_NODES.map((node) => {
                  const isSelected = node.id === selectedNodeId;
                  const isHovered = node.id === hoveredNodeId;
                  const isActive = isSelected || isHovered;
                  const isNeighbor = !isActive && neighborIds.has(node.id);
                  const isVisible = visibleNodeIds.has(node.id);
                  const palette = LAYER_COLORS[node.layer];
                  const pos = getNodePosition(node);

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      opacity={isVisible ? 1 : 0.25}
                      onClick={() => setSelectedNodeId(node.id)}
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(null)}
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

                      {/* Focus Halo on Active & Connected Neighbor Cards */}
                      {(isActive || isNeighbor) && (
                        <rect
                          x="-3"
                          y="-3"
                          width={NODE_WIDTH + 6}
                          height={NODE_HEIGHT + 6}
                          rx="13"
                          fill="none"
                          stroke="#BF0000"
                          strokeWidth={isActive ? 5 : 3}
                          strokeOpacity={isActive ? 0.2 : 0.12}
                        />
                      )}

                      {/* Card Body */}
                      <rect
                        width={NODE_WIDTH}
                        height={NODE_HEIGHT}
                        rx="10"
                        fill="#FFFFFF"
                        filter={`url(#${shadowId})`}
                        stroke={
                          isActive
                            ? "#BF0000"
                            : isNeighbor
                              ? "#E11D48"
                              : "#94A3B8"
                        }
                        strokeWidth={isActive ? 2.4 : 1.5}
                      />

                      {/* 4px Left Domain Accent Bar */}
                      <g clipPath={`url(#topo-${uid}-card-clip-${node.id})`}>
                        <rect
                          x="0"
                          y="0"
                          width="5"
                          height={NODE_HEIGHT}
                          fill={palette.accent}
                        />
                      </g>

                      {/* Clipped Node Text */}
                      <g clipPath={`url(#topo-${uid}-text-clip-${node.id})`}>
                        <text
                          x="15"
                          y="23"
                          fontSize="11.5"
                          fontWeight="700"
                          fill="#0F172A"
                        >
                          {node.shortLabel}
                        </text>
                        <text
                          x="15"
                          y="40"
                          fontSize="9.5"
                          fontWeight="600"
                          fill="#475569"
                        >
                          {node.layer}
                        </text>
                        <text
                          x="15"
                          y="55"
                          fontSize="9"
                          fontFamily="monospace"
                          fill="#475569"
                        >
                          {node.port}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Compact Legend Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2 text-[11px] text-[#475569]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="inline-block h-0.5 w-5 bg-[#64748B]" />
                Sync (HTTPS / JDBC / RESP)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#64748B]" />
                Async / Scrape (Kafka / Metrics)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#BF0000]">
                <span className="inline-block h-0.5 w-5 bg-[#BF0000]" />
                Selected Route
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {TOPOLOGY_LAYERS.map((layer) => (
                <span
                  key={layer}
                  className="inline-flex items-center gap-1.5 font-medium"
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: LAYER_COLORS[layer].accent }}
                  />
                  {layer}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Rich Detail Inspector Card */}
        <div
          className="min-w-0 rounded-2xl border border-[#D6D1C7] bg-white p-5 shadow-2xs sm:p-6"
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${LAYER_COLORS[selectedNode.layer].badge}`}
            >
              {selectedNode.layer}
            </span>
            <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 font-mono text-xs text-[#475569]">
              {selectedNode.port}
            </span>
          </div>

          <h3 className="mt-3 break-words text-xl font-bold text-[#0F172A]">
            {selectedNode.name}
          </h3>
          <p className="mt-1 break-words font-mono text-xs text-[#4338CA]">
            {selectedNode.tech}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            {selectedNode.role}
          </p>

          <div className="mt-5 min-w-0 space-y-4">
            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                <FolderCode className="h-3.5 w-3.5 shrink-0 text-[#BF0000]" />
                Source Paths
              </h4>
              <ul className="mt-1.5 space-y-1">
                {selectedNode.sourcePaths.map((p) => (
                  <li
                    key={p}
                    className="break-all rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#0F172A]"
                  >
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Failure Modes &amp; Safeguards
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#475569]">
                {selectedNode.failureModes.map((fm) => (
                  <li key={fm} className="break-words">
                    {fm}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                <BarChart3 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Key Metrics &amp; Verification
              </h4>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selectedNode.metrics.map((m) => (
                  <span
                    key={m}
                    className="break-words rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#0F172A]"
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
