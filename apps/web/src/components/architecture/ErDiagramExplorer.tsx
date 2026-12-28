"use client";

import React, { useEffect, useMemo, useState } from "react";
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

const DOMAIN_BADGE: Record<SchemaDomain, string> = {
  "Catalog & Reviews": "bg-red-50 text-[#BF0000] border-red-200",
  "Inventory & Pricing": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Booking & Payment": "bg-indigo-50 text-[#312E81] border-indigo-200",
  "Outbox & Batch": "bg-amber-50 text-amber-800 border-amber-200",
  "Go Edge Worker": "bg-zinc-100 text-[#171717] border-zinc-300",
};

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
  if (full.length <= 32) return full;
  return `${full.slice(0, 31)}…`;
}

export function ErDiagramExplorer() {
  const [selectedDomain, setSelectedDomain] = useState<SchemaDomain | "All">(
    "All",
  );
  const [selectedTableName, setSelectedTableName] =
    useState<string>("room_inventory");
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

  const selectedTable: ErTable =
    ER_TABLES.find((t) => t.name === selectedTableName) ?? ER_TABLES[0];

  const svgWidthPct = `${Math.round(zoom * 100)}%`;
  const svgMinWidthPx = Math.round(780 * zoom);

  return (
    <div className="min-w-0 space-y-6">
      {/* Domain Filter Chips */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
          <Database className="h-3.5 w-3.5 shrink-0" />
          Domain:
        </span>
        <button
          type="button"
          onClick={() => setSelectedDomain("All")}
          className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            selectedDomain === "All"
              ? "border-[#171717] bg-[#171717] text-white"
              : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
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
                : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
            }`}
          >
            {domain}
          </button>
        ))}
      </div>

      {/* Tap-Friendly Quick Table Picker (especially helpful on mobile) */}
      <div className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-3.5 shadow-2xs">
        <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
            Quick Table Picker ({visibleTables.length})
          </span>
          <span className="text-[11px] text-[#71717A]">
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
                    : "border-[#E5E2DC] bg-[#FAF9F7] text-[#171717] hover:bg-white"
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
              : "min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-2xs"
          }
        >
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#171717]">
                PostgreSQL 16 &amp; H2 Portable Schema Map
              </h2>
              <p className="text-xs text-[#71717A]">
                Click any table to inspect columns &amp; indexes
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
              diagramLabel="ER Diagram"
            />
          </div>

          <div
            className={`min-w-0 overflow-auto rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-2 ${
              isFullscreen ? "min-h-0 flex-1" : ""
            }`}
          >
            <svg
              viewBox="0 0 1210 625"
              style={{ width: svgWidthPct, minWidth: `${svgMinWidthPx}px` }}
              className="h-auto block"
              role="img"
              aria-label="Entity Relationship diagram for 18 TabiTravel tables"
            >
              <defs>
                {ER_TABLES.map((table) => (
                  <React.Fragment key={`clips-${table.name}`}>
                    <clipPath id={`er-head-clip-${table.name}`}>
                      <rect x="8" y="2" width={CARD_WIDTH - 72} height={HEADER_HEIGHT - 4} />
                    </clipPath>
                    <clipPath id={`er-body-clip-${table.name}`}>
                      <rect
                        x="8"
                        y={HEADER_HEIGHT + 2}
                        width={CARD_WIDTH - 16}
                        height={CARD_HEIGHT - HEADER_HEIGHT - 6}
                      />
                    </clipPath>
                  </React.Fragment>
                ))}
              </defs>

              {ER_TABLES.map((table) => {
                const isSelected = table.name === selectedTableName;
                const isVisible = visibleNames.has(table.name);
                const x = X_MAP[table.x] ?? table.x;
                const y = Y_MAP[table.y] ?? table.y;
                const [line1, line2] = splitTableName(table.name);

                return (
                  <g
                    key={table.name}
                    transform={`translate(${x}, ${y})`}
                    opacity={isVisible ? 1 : 0.22}
                    onClick={() => setSelectedTableName(table.name)}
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
                    <rect
                      width={CARD_WIDTH}
                      height={CARD_HEIGHT}
                      rx="8"
                      fill={isSelected ? "#FEF2F2" : "#FFFFFF"}
                      stroke={isSelected ? "#BF0000" : "#D4D4D8"}
                      strokeWidth={isSelected ? 2.4 : 1.3}
                    />
                    <rect
                      width={CARD_WIDTH}
                      height={HEADER_HEIGHT}
                      rx="8"
                      fill={isSelected ? "#BF0000" : "#171717"}
                    />
                    <rect
                      y={HEADER_HEIGHT - 8}
                      width={CARD_WIDTH}
                      height="8"
                      fill={isSelected ? "#BF0000" : "#171717"}
                    />
                    <g clipPath={`url(#er-head-clip-${table.name})`}>
                      {line2 ? (
                        <text
                          x="10"
                          y="14"
                          fontSize="9.8"
                          fontWeight="700"
                          fill="#FFFFFF"
                        >
                          <tspan x="10" dy="0">
                            {line1}
                          </tspan>
                          <tspan x="10" dy="12">
                            {line2}
                          </tspan>
                        </text>
                      ) : (
                        <text
                          x="10"
                          y="22"
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#FFFFFF"
                        >
                          {line1}
                        </text>
                      )}
                    </g>
                    <text
                      x={CARD_WIDTH - 10}
                      y="21"
                      textAnchor="end"
                      fontSize="8.5"
                      fontWeight="600"
                      fill="#E4E4E7"
                    >
                      {table.migration}
                    </text>
                    <g clipPath={`url(#er-body-clip-${table.name})`}>
                      {table.columns.slice(0, 4).map((col, idx) => (
                        <text
                          key={col.name}
                          x="10"
                          y={HEADER_HEIGHT + 19 + idx * 18}
                          fontSize="9.2"
                          fontFamily="monospace"
                          fill="#3F3F46"
                        >
                          {truncateColumnLine(col.name, col.type)}
                        </text>
                      ))}
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Table Inspector */}
        <div
          className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6"
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DOMAIN_BADGE[selectedTable.domain]}`}
            >
              {selectedTable.domain}
            </span>
            <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 font-mono text-xs font-semibold text-[#171717]">
              Migration {selectedTable.migration}
            </span>
          </div>

          <h3 className="mt-3 break-words font-mono text-xl font-bold text-[#171717]">
            {selectedTable.name}
          </h3>
          <p className="mt-1 text-sm text-[#52525B]">
            {selectedTable.description}
          </p>

          <div className="mt-4 min-w-0 overflow-x-auto rounded-xl border border-[#E5E2DC]">
            <table className="w-full min-w-[340px] text-left text-xs">
              <thead className="bg-[#FAF9F7] text-[#71717A]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Column</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Constraint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DC]">
                {selectedTable.columns.map((col) => (
                  <tr key={col.name}>
                    <td className="break-all px-3 py-1.5 font-mono font-semibold text-[#171717]">
                      {col.name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 font-mono text-[#52525B]">
                      {col.type}
                    </td>
                    <td className="px-3 py-1.5 text-[#312E81]">
                      {col.constraint ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 min-w-0 space-y-3">
            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#BF0000]" />
                Indexes &amp; Uniqueness
              </h4>
              <ul className="mt-1 space-y-1">
                {selectedTable.indexes.map((idx) => (
                  <li
                    key={idx}
                    className="break-words rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#171717]"
                  >
                    {idx}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-[#312E81]" />
                Relations
              </h4>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {selectedTable.relations.map((rel) => (
                  <span
                    key={rel}
                    className="break-words rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#52525B]"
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
