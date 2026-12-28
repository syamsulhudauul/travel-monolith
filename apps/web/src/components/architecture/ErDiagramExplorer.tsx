"use client";

import React, { useMemo, useState } from "react";
import { Database, KeyRound, Link2 } from "lucide-react";
import {
  ER_TABLES,
  SCHEMA_DOMAINS,
  type ErTable,
  type SchemaDomain,
} from "@/lib/architecture-data";

const DOMAIN_BADGE: Record<SchemaDomain, string> = {
  "Catalog & Reviews": "bg-red-50 text-[#BF0000] border-red-200",
  "Inventory & Pricing": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Booking & Payment": "bg-indigo-50 text-[#312E81] border-indigo-200",
  "Outbox & Batch": "bg-amber-50 text-amber-800 border-amber-200",
  "Go Edge Worker": "bg-zinc-100 text-[#171717] border-zinc-300",
};

export function ErDiagramExplorer() {
  const [selectedDomain, setSelectedDomain] = useState<SchemaDomain | "All">(
    "All",
  );
  const [selectedTableName, setSelectedTableName] =
    useState<string>("room_inventory");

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

  return (
    <div className="space-y-6">
      {/* Domain Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
          <Database className="h-3.5 w-3.5" />
          Domain:
        </span>
        <button
          type="button"
          onClick={() => setSelectedDomain("All")}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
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
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              selectedDomain === domain
                ? "border-[#BF0000] bg-[#BF0000] text-white"
                : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
            }`}
          >
            {domain}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive SVG ER Diagram */}
        <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-2xs lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#171717]">
              PostgreSQL 16 &amp; H2 Portable Schema Map
            </h2>
            <span className="text-xs text-[#71717A]">
              Click any table to inspect columns &amp; indexes
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-2">
            <svg
              viewBox="0 0 1040 520"
              className="h-auto min-w-[700px] w-full"
              role="img"
              aria-label="Entity Relationship diagram for 18 TabiTravel tables"
            >
              {ER_TABLES.map((table) => {
                const isSelected = table.name === selectedTableName;
                const isVisible = visibleNames.has(table.name);
                return (
                  <g
                    key={table.name}
                    transform={`translate(${table.x}, ${table.y})`}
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
                    <rect
                      width="175"
                      height="96"
                      rx="8"
                      fill={isSelected ? "#FEF2F2" : "#FFFFFF"}
                      stroke={isSelected ? "#BF0000" : "#D4D4D8"}
                      strokeWidth={isSelected ? 2.4 : 1.3}
                    />
                    <rect
                      width="175"
                      height="24"
                      rx="8"
                      fill={isSelected ? "#BF0000" : "#171717"}
                    />
                    <text
                      x="10"
                      y="16"
                      fontSize="10.5"
                      fontWeight="700"
                      fill="#FFFFFF"
                    >
                      {table.name}
                    </text>
                    <text
                      x="165"
                      y="16"
                      textAnchor="end"
                      fontSize="8.5"
                      fontWeight="600"
                      fill="#F4F4F5"
                    >
                      {table.migration}
                    </text>
                    {table.columns.slice(0, 4).map((col, idx) => (
                      <text
                        key={col.name}
                        x="10"
                        y={42 + idx * 14}
                        fontSize="9"
                        fontFamily="monospace"
                        fill="#3F3F46"
                      >
                        {col.name}: {col.type}
                      </text>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Table Inspector */}
        <div
          className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-2xs lg:col-span-5"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DOMAIN_BADGE[selectedTable.domain]}`}
            >
              {selectedTable.domain}
            </span>
            <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 font-mono text-xs font-semibold text-[#171717]">
              Migration {selectedTable.migration}
            </span>
          </div>

          <h3 className="mt-3 font-mono text-xl font-bold text-[#171717]">
            {selectedTable.name}
          </h3>
          <p className="mt-1 text-sm text-[#52525B]">
            {selectedTable.description}
          </p>

          <div className="mt-4 overflow-hidden rounded-xl border border-[#E5E2DC]">
            <table className="w-full text-left text-xs">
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
                    <td className="px-3 py-1.5 font-mono font-semibold text-[#171717]">
                      {col.name}
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[#52525B]">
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

          <div className="mt-4 space-y-3">
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <KeyRound className="h-3.5 w-3.5 text-[#BF0000]" />
                Indexes &amp; Uniqueness
              </h4>
              <ul className="mt-1 space-y-1">
                {selectedTable.indexes.map((idx) => (
                  <li
                    key={idx}
                    className="rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#171717]"
                  >
                    {idx}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
                <Link2 className="h-3.5 w-3.5 text-[#312E81]" />
                Relations
              </h4>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {selectedTable.relations.map((rel) => (
                  <span
                    key={rel}
                    className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#52525B]"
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
