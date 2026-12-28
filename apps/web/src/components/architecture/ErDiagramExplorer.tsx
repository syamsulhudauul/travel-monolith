"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { Database, KeyRound, Link2 } from "lucide-react";
import { DiagramToolbar } from "@/components/architecture/DiagramToolbar";
import {
  ER_TABLES,
  SCHEMA_DOMAINS,
  type ErTable,
  type SchemaDomain,
} from "@/lib/architecture-data";

const CARD_WIDTH = 216;
const CARD_HEIGHT = 128;
const HEADER_HEIGHT = 36;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 1.75;
const ZOOM_STEP = 0.25;

const X_MAP: Record<number, number> = {
  30: 24,
  230: 260,
  430: 496,
  640: 732,
  840: 968,
};

const Y_MAP: Record<number, number> = {
  30: 24,
  165: 174,
  300: 324,
  430: 474,
};

const DOMAIN_META: Record<
  SchemaDomain,
  { badge: string; accent: string; legendLabel: string }
> = {
  "Catalog & Reviews": {
    badge: "bg-teal-50 text-[#0F766E] border-teal-200",
    accent: "#0F766E",
    legendLabel: "Catalog & Reviews",
  },
  "Inventory & Pricing": {
    badge: "bg-amber-50 text-[#B45309] border-amber-200",
    accent: "#B45309",
    legendLabel: "Inventory & Pricing",
  },
  "Booking & Payment": {
    badge: "bg-red-50 text-[#BF0000] border-red-200",
    accent: "#BF0000",
    legendLabel: "Booking & Payment",
  },
  "Outbox & Batch": {
    badge: "bg-indigo-50 text-[#4338CA] border-indigo-200",
    accent: "#4338CA",
    legendLabel: "Outbox & Batch",
  },
  "Go Edge Worker": {
    badge: "bg-slate-100 text-[#334155] border-slate-300",
    accent: "#334155",
    legendLabel: "Go Edge Worker",
  },
};

interface ErRelationEdge {
  id: string;
  from: string; // parent / 1-side
  to: string; // child / FK-side
  cardinality: "1:N" | "1:1";
  dashed?: boolean;
  label: string;
  d: string;
}

const ER_EDGES: ErRelationEdge[] = [
  {
    id: "hotels->room_types",
    from: "hotels",
    to: "room_types",
    cardinality: "1:N",
    label: "1:N hotel_id",
    d: "M 240 88 L 260 88",
  },
  {
    id: "room_types->rate_plans",
    from: "room_types",
    to: "rate_plans",
    cardinality: "1:N",
    label: "1:N room_type_id",
    d: "M 476 88 L 496 88",
  },
  {
    id: "hotels->hotel_amenities",
    from: "hotels",
    to: "hotel_amenities",
    cardinality: "1:N",
    label: "1:N hotel_id",
    d: "M 132 152 L 132 174",
  },
  {
    id: "hotels->reviews",
    from: "hotels",
    to: "reviews",
    cardinality: "1:N",
    label: "1:N hotel_id",
    d: "M 196 152 L 196 157 Q 196 163, 202 163 L 362 163 Q 368 163, 368 169 L 368 174",
  },
  {
    id: "hotels->room_inventory",
    from: "hotels",
    to: "room_inventory",
    cardinality: "1:N",
    label: "1:N hotel_id",
    d: "M 132 24 L 132 16 Q 132 10, 138 10 L 834 10 Q 840 10, 840 16 L 840 24",
  },
  {
    id: "room_types->room_inventory",
    from: "room_types",
    to: "room_inventory",
    cardinality: "1:N",
    label: "1:N room_type_id",
    d: "M 410 152 L 410 155 Q 410 160, 415 160 L 775 160 Q 780 160, 780 155 L 780 152",
  },
  {
    id: "users->bookings",
    from: "users",
    to: "bookings",
    cardinality: "1:N",
    label: "1:N owner_user_id",
    d: "M 968 88 L 964 88 Q 958 88, 958 94 L 958 160 Q 958 166, 952 166 L 640 166 Q 634 166, 634 170 L 634 174",
  },
  {
    id: "bookings->booking_nights",
    from: "bookings",
    to: "booking_nights",
    cardinality: "1:N",
    label: "1:N booking_id",
    d: "M 604 302 L 604 324",
  },
  {
    id: "room_types->booking_nights",
    from: "room_types",
    to: "booking_nights",
    cardinality: "1:N",
    label: "1:N room_type_id",
    d: "M 466 152 L 466 156 Q 466 162, 472 162 L 482 162 Q 488 162, 488 168 L 488 358 Q 488 364, 492 364 L 496 364",
  },
  {
    id: "bookings->payment_attempts",
    from: "bookings",
    to: "payment_attempts",
    cardinality: "1:N",
    label: "1:N booking_id",
    d: "M 496 252 L 487 252 Q 481 252, 481 258 L 481 307 Q 481 313, 475 313 L 374 313 Q 368 313, 368 319 L 368 324",
  },
  {
    id: "payment_attempts->webhook_events",
    from: "payment_attempts",
    to: "webhook_events",
    cardinality: "1:N",
    dashed: true,
    label: "1:N provider_attempt_id",
    d: "M 260 388 L 240 388",
  },
  {
    id: "bookings->outbox_events",
    from: "bookings",
    to: "outbox_events",
    cardinality: "1:N",
    dashed: true,
    label: "1:N aggregate_id",
    d: "M 680 302 L 680 307 Q 680 313, 686 313 L 1070 313 Q 1076 313, 1076 319 L 1076 324",
  },
  {
    id: "fx_rates->bookings",
    from: "fx_rates",
    to: "bookings",
    cardinality: "1:N",
    dashed: true,
    label: "1:N fx_rate_applied",
    d: "M 1076 174 L 1076 164 Q 1076 158, 1070 158 L 670 158 Q 664 158, 664 164 L 664 174",
  },
  {
    id: "notification_dedup->notification_cancelled_bookings",
    from: "notification_dedup",
    to: "notification_cancelled_bookings",
    cardinality: "1:1",
    dashed: true,
    label: "1:1 booking_id",
    d: "M 476 538 L 496 538",
  },
];

function splitTableName(name: string): [string, string | null] {
  if (name.length <= 15) return [name, null];
  const underscoreIndices: number[] = [];
  for (let i = 0; i < name.length; i += 1) {
    if (name[i] === "_") underscoreIndices.push(i);
  }
  if (underscoreIndices.length === 0) return [name, null];

  const target = name.length / 2;
  let bestIdx = underscoreIndices[0];
  let bestDist = Math.abs(bestIdx - target);
  for (const idx of underscoreIndices) {
    const dist = Math.abs(idx - target);
    if (dist < bestDist) {
      bestIdx = idx;
      bestDist = dist;
    }
  }
  return [name.slice(0, bestIdx + 1), name.slice(bestIdx + 1)];
}

function truncateColumnLine(name: string, type: string): string {
  const full = `${name}: ${type}`;
  if (full.length <= 30) return full;
  return `${full.slice(0, 29)}…`;
}

export function ErDiagramExplorer() {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");

  const [selectedDomain, setSelectedDomain] = useState<SchemaDomain | "All">(
    "All",
  );
  const [selectedTableName, setSelectedTableName] =
    useState<string>("room_inventory");
  const [hoveredTableName, setHoveredTableName] = useState<string | null>(null);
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

  const visibleTables = useMemo(() => {
    if (selectedDomain === "All") return ER_TABLES;
    return ER_TABLES.filter((t) => t.domain === selectedDomain);
  }, [selectedDomain]);

  const visibleNames = useMemo(
    () => new Set(visibleTables.map((t) => t.name)),
    [visibleTables],
  );

  const activeFocusTable = hoveredTableName ?? selectedTableName;

  const neighborNames = useMemo(() => {
    const neighbors = new Set<string>();
    for (const edge of ER_EDGES) {
      if (edge.from === activeFocusTable) neighbors.add(edge.to);
      if (edge.to === activeFocusTable) neighbors.add(edge.from);
    }
    return neighbors;
  }, [activeFocusTable]);

  const selectedTable: ErTable =
    ER_TABLES.find((t) => t.name === selectedTableName) ?? ER_TABLES[0];

  const svgWidthPct = `${Math.round(zoom * 100)}%`;
  const svgMinWidthPx = Math.round(780 * zoom);

  const shadowId = `er-${uid}-shadow`;
  const oneStartId = `er-${uid}-one-start`;
  const oneStartActiveId = `er-${uid}-one-start-active`;
  const oneEndId = `er-${uid}-one-end`;
  const oneEndActiveId = `er-${uid}-one-end-active`;
  const manyEndId = `er-${uid}-many-end`;
  const manyEndActiveId = `er-${uid}-many-end-active`;

  return (
    <div className="min-w-0 space-y-6">
      {/* Domain Filter Chips */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
          <Database className="h-3.5 w-3.5 shrink-0" />
          Domain:
        </span>
        <button
          type="button"
          onClick={() => setSelectedDomain("All")}
          className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            selectedDomain === "All"
              ? "border-[#0F172A] bg-[#0F172A] text-white"
              : "border-[#D6D1C7] bg-white text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          All 18 Tables (16 Flyway + 2 Go)
        </button>
        {SCHEMA_DOMAINS.map((domain) => (
          <button
            key={domain}
            type="button"
            onClick={() => setSelectedDomain(domain)}
            className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              selectedDomain === domain
                ? "border-[#BF0000] bg-[#BF0000] text-white"
                : "border-[#D6D1C7] bg-white text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            {domain}
          </button>
        ))}
      </div>

      {/* Tap-Friendly Quick Table Picker (especially helpful on mobile) */}
      <div className="min-w-0 rounded-2xl border border-[#D6D1C7] bg-white p-3.5 shadow-2xs">
        <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
            Quick Table Picker ({visibleTables.length})
          </span>
          <span className="text-[11px] text-[#475569]">
            Tap any table to inspect
          </span>
        </div>
        <div
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="group"
          aria-label="Quick table picker"
        >
          {visibleTables.map((table) => {
            const isSelected = table.name === selectedTableName;
            return (
              <button
                key={table.name}
                type="button"
                onClick={() => setSelectedTableName(table.name)}
                aria-pressed={isSelected}
                className={`min-h-[36px] shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                  isSelected
                    ? "border-[#BF0000] bg-[#BF0000] text-white shadow-2xs"
                    : "border-[#D6D1C7] bg-[#FAF9F7] text-[#0F172A] hover:bg-white"
                }`}
              >
                {table.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)]">
        {/* Interactive SVG ER Diagram */}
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
                PostgreSQL 16 &amp; H2 Portable Schema Map
              </h2>
              <p className="text-xs text-[#475569]">
                Click or hover any table to highlight FK relationships &amp; inspect columns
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
              diagramLabel="ER Diagram"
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
              viewBox="0 0 1210 625"
              style={{ width: svgWidthPct, minWidth: `${svgMinWidthPx}px` }}
              className="block h-auto"
              role="img"
              aria-label="Entity Relationship diagram for 18 TabiTravel tables"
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

                {/* Crow's-Foot Cardinality Markers (1-side bar) */}
                <marker
                  id={oneStartId}
                  viewBox="0 0 10 10"
                  refX="2"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  orient="auto"
                >
                  <path
                    d="M 4 1.5 L 4 8.5"
                    stroke="#64748B"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    fill="none"
                  />
                </marker>
                <marker
                  id={oneStartActiveId}
                  viewBox="0 0 10 10"
                  refX="2"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  orient="auto"
                >
                  <path
                    d="M 4 1.5 L 4 8.5"
                    stroke="#BF0000"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </marker>

                {/* 1-side end bar (for 1:1 relationships) */}
                <marker
                  id={oneEndId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  orient="auto"
                >
                  <path
                    d="M 6 1.5 L 6 8.5"
                    stroke="#64748B"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    fill="none"
                  />
                </marker>
                <marker
                  id={oneEndActiveId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  orient="auto"
                >
                  <path
                    d="M 6 1.5 L 6 8.5"
                    stroke="#BF0000"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </marker>

                {/* Crow's-Foot N-side fork */}
                <marker
                  id={manyEndId}
                  viewBox="0 0 12 12"
                  refX="11"
                  refY="6"
                  markerWidth="10"
                  markerHeight="10"
                  orient="auto"
                >
                  <path
                    d="M 0 6 L 11 6 M 11 1.5 L 3 6 L 11 10.5"
                    stroke="#64748B"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </marker>
                <marker
                  id={manyEndActiveId}
                  viewBox="0 0 12 12"
                  refX="11"
                  refY="6"
                  markerWidth="10"
                  markerHeight="10"
                  orient="auto"
                >
                  <path
                    d="M 0 6 L 11 6 M 11 1.5 L 3 6 L 11 10.5"
                    stroke="#BF0000"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </marker>

                {ER_TABLES.map((table) => (
                  <React.Fragment key={`clips-${table.name}`}>
                    <clipPath id={`er-${uid}-card-clip-${table.name}`}>
                      <rect
                        x="0"
                        y="0"
                        width={CARD_WIDTH}
                        height={CARD_HEIGHT}
                        rx="8"
                      />
                    </clipPath>
                    <clipPath id={`er-${uid}-head-clip-${table.name}`}>
                      <rect
                        x="12"
                        y="2"
                        width={CARD_WIDTH - 68}
                        height={HEADER_HEIGHT - 4}
                      />
                    </clipPath>
                    <clipPath id={`er-${uid}-body-clip-${table.name}`}>
                      <rect
                        x="12"
                        y={HEADER_HEIGHT + 2}
                        width={CARD_WIDTH - 20}
                        height={CARD_HEIGHT - HEADER_HEIGHT - 6}
                      />
                    </clipPath>
                  </React.Fragment>
                ))}
              </defs>

              {/* Routed FK Connectors (rendered before table cards) */}
              <g data-layer="er-edges">
                {ER_EDGES.map((edge) => {
                  const highlighted =
                    edge.from === activeFocusTable ||
                    edge.to === activeFocusTable;
                  const domainDimmed =
                    !visibleNames.has(edge.from) && !visibleNames.has(edge.to);
                  const focusDimmed =
                    !highlighted && Boolean(activeFocusTable);
                  const edgeOpacity = domainDimmed
                    ? 0.14
                    : focusDimmed
                      ? 0.3
                      : 1;

                  const startMarker = highlighted
                    ? oneStartActiveId
                    : oneStartId;
                  const endMarker =
                    edge.cardinality === "1:1"
                      ? highlighted
                        ? oneEndActiveId
                        : oneEndId
                      : highlighted
                        ? manyEndActiveId
                        : manyEndId;

                  return (
                    <path
                      key={edge.id}
                      d={edge.d}
                      fill="none"
                      stroke={highlighted ? "#BF0000" : "#64748B"}
                      strokeWidth={highlighted ? 2.5 : 1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={edge.dashed ? "5 4" : undefined}
                      opacity={edgeOpacity}
                      markerStart={`url(#${startMarker})`}
                      markerEnd={`url(#${endMarker})`}
                      style={{ transition: "opacity 150ms ease" }}
                    >
                      <title>{`${edge.from} -> ${edge.to} (${edge.label})`}</title>
                    </path>
                  );
                })}
              </g>

              {/* Table Cards */}
              <g data-layer="er-nodes">
                {ER_TABLES.map((table) => {
                  const isSelected = table.name === selectedTableName;
                  const isHovered = table.name === hoveredTableName;
                  const isActive = isSelected || isHovered;
                  const isNeighbor = !isActive && neighborNames.has(table.name);
                  const isVisible = visibleNames.has(table.name);
                  const x = X_MAP[table.x] ?? table.x;
                  const y = Y_MAP[table.y] ?? table.y;
                  const [line1, line2] = splitTableName(table.name);
                  const domainAccent = DOMAIN_META[table.domain].accent;

                  return (
                    <g
                      key={table.name}
                      transform={`translate(${x}, ${y})`}
                      opacity={isVisible ? 1 : 0.22}
                      onClick={() => setSelectedTableName(table.name)}
                      onMouseEnter={() => setHoveredTableName(table.name)}
                      onMouseLeave={() => setHoveredTableName(null)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedTableName(table.name);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`Inspect table ${table.name}`}
                      aria-pressed={isSelected}
                      className="cursor-pointer focus:outline-none"
                    >
                      <title>{`${table.name} (${table.migration})`}</title>

                      {/* Focus Halo on Active & Connected Neighbor Cards */}
                      {(isActive || isNeighbor) && (
                        <rect
                          x="-3"
                          y="-3"
                          width={CARD_WIDTH + 6}
                          height={CARD_HEIGHT + 6}
                          rx="11"
                          fill="none"
                          stroke="#BF0000"
                          strokeWidth={isActive ? 5 : 3}
                          strokeOpacity={isActive ? 0.2 : 0.12}
                        />
                      )}

                      {/* Crisp White Card with Soft Shadow */}
                      <rect
                        width={CARD_WIDTH}
                        height={CARD_HEIGHT}
                        rx="8"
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

                      {/* Subtle Header Tint + 4px Left Domain Accent Bar */}
                      <g clipPath={`url(#er-${uid}-card-clip-${table.name})`}>
                        <rect
                          x="0"
                          y="0"
                          width={CARD_WIDTH}
                          height={HEADER_HEIGHT}
                          fill={isActive ? "#FEF2F2" : "#F8FAFC"}
                        />
                        <line
                          x1="0"
                          y1={HEADER_HEIGHT}
                          x2={CARD_WIDTH}
                          y2={HEADER_HEIGHT}
                          stroke={isActive ? "#FECACA" : "#E2E8F0"}
                          strokeWidth="1"
                        />
                        <rect
                          x="0"
                          y="0"
                          width="5"
                          height={CARD_HEIGHT}
                          fill={domainAccent}
                        />
                      </g>

                      {/* Table Title */}
                      <g clipPath={`url(#er-${uid}-head-clip-${table.name})`}>
                        {line2 ? (
                          <text
                            x="13"
                            y="15"
                            fontSize="9.8"
                            fontWeight="700"
                            fill="#0F172A"
                          >
                            <tspan x="13" dy="0">
                              {line1}
                            </tspan>
                            <tspan x="13" dy="12">
                              {line2}
                            </tspan>
                          </text>
                        ) : (
                          <text
                            x="13"
                            y="22"
                            fontSize="10.5"
                            fontWeight="700"
                            fill="#0F172A"
                          >
                            {line1}
                          </text>
                        )}
                      </g>

                      {/* Migration Label */}
                      <text
                        x={CARD_WIDTH - 10}
                        y="22"
                        textAnchor="end"
                        fontSize="8.5"
                        fontWeight="600"
                        fill="#475569"
                      >
                        {table.migration}
                      </text>

                      {/* Top Columns Preview */}
                      <g clipPath={`url(#er-${uid}-body-clip-${table.name})`}>
                        {table.columns.slice(0, 4).map((col, idx) => (
                          <text
                            key={col.name}
                            x="13"
                            y={HEADER_HEIGHT + 19 + idx * 18}
                            fontSize="9.2"
                            fontFamily="monospace"
                            fill="#475569"
                          >
                            {truncateColumnLine(col.name, col.type)}
                          </text>
                        ))}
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
                FK Relation (1:N crow&apos;s-foot)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#64748B]" />
                Logical / Async Ref (1:N or 1:1)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#BF0000]">
                <span className="inline-block h-0.5 w-5 bg-[#BF0000]" />
                Active Table Relations
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {SCHEMA_DOMAINS.map((domain) => (
                <span
                  key={domain}
                  className="inline-flex items-center gap-1.5 font-medium"
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: DOMAIN_META[domain].accent }}
                  />
                  {DOMAIN_META[domain].legendLabel}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Table Inspector */}
        <div
          className="min-w-0 rounded-2xl border border-[#D6D1C7] bg-white p-5 shadow-2xs sm:p-6"
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DOMAIN_META[selectedTable.domain].badge}`}
            >
              {selectedTable.domain}
            </span>
            <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F172A]">
              Migration {selectedTable.migration}
            </span>
          </div>

          <h3 className="mt-3 break-words font-mono text-xl font-bold text-[#0F172A]">
            {selectedTable.name}
          </h3>
          <p className="mt-1 text-sm text-[#475569]">
            {selectedTable.description}
          </p>

          <div className="mt-4 min-w-0 overflow-x-auto rounded-xl border border-[#E5E2DC]">
            <table className="w-full min-w-[340px] text-left text-xs">
              <thead className="bg-[#FAF9F7] text-[#475569]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Column</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Constraint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DC]">
                {selectedTable.columns.map((col) => (
                  <tr key={col.name}>
                    <td className="break-all px-3 py-1.5 font-mono font-semibold text-[#0F172A]">
                      {col.name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 font-mono text-[#475569]">
                      {col.type}
                    </td>
                    <td className="px-3 py-1.5 text-[#4338CA]">
                      {col.constraint ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 min-w-0 space-y-3">
            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#BF0000]" />
                Indexes &amp; Uniqueness
              </h4>
              <ul className="mt-1 space-y-1">
                {selectedTable.indexes.map((idx) => (
                  <li
                    key={idx}
                    className="break-words rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#0F172A]"
                  >
                    {idx}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-[#4338CA]" />
                Relations
              </h4>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {selectedTable.relations.map((rel) => (
                  <span
                    key={rel}
                    className="break-words rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#475569]"
                  >
                    {rel}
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
