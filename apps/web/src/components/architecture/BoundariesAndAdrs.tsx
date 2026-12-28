"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Plug, Search, Shield } from "lucide-react";
import {
  ADR_SUMMARIES,
  ARCHUNIT_RULES,
  MODULE_PORTS,
} from "@/lib/architecture-data";

export function BoundariesAndAdrs() {
  const [query, setQuery] = useState("");

  const filteredAdrs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ADR_SUMMARIES;
    return ADR_SUMMARIES.filter(
      (adr) =>
        adr.id.toLowerCase().includes(q) ||
        adr.title.toLowerCase().includes(q) ||
        adr.context.toLowerCase().includes(q) ||
        adr.decisions.some((d) => d.toLowerCase().includes(q)),
    );
  }, [query]);

  return (
    <div className="min-w-0 space-y-8">
      {/* ArchUnit Enforcement Rules */}
      <section className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex min-w-0 items-center gap-2">
          <Shield className="h-5 w-5 shrink-0 text-[#BF0000]" />
          <h2 className="text-lg font-bold text-[#171717]">
            ArchUnit Module Boundary Rules
          </h2>
        </div>
        <p className="mt-1 text-sm text-[#52525B]">
          Enforced on every build via{" "}
          <code className="break-all rounded bg-[#FAF9F7] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
            ModularMonolithArchitectureTest.java
          </code>
        </p>

        <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
          {ARCHUNIT_RULES.map((rule) => (
            <div
              key={rule.id}
              className="min-w-0 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-4"
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className="shrink-0 rounded-md bg-[#312E81] px-2 py-0.5 text-xs font-bold text-white">
                  {rule.id}
                </span>
                <span className="min-w-0 truncate font-mono text-[11px] text-[#71717A]">
                  {rule.methodName}()
                </span>
              </div>
              <p className="mt-2 break-words text-sm font-semibold text-[#171717]">
                {rule.rule}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                {rule.rationale}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Module Port Matrix */}
      <section className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex min-w-0 items-center gap-2">
          <Plug className="h-5 w-5 shrink-0 text-[#312E81]" />
          <h2 className="break-words text-lg font-bold text-[#171717]">
            Cross-Module Port Matrix (com.tabitravel.common.port.*)
          </h2>
        </div>
        <div className="mt-4 min-w-0 overflow-x-auto rounded-xl border border-[#E5E2DC]">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="bg-[#FAF9F7] text-[#71717A]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Port Interface</th>
                <th className="px-4 py-2.5 font-semibold">Provider (@Primary)</th>
                <th className="px-4 py-2.5 font-semibold">Consumers</th>
                <th className="px-4 py-2.5 font-semibold">Standalone Fallback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {MODULE_PORTS.map((m) => (
                <tr key={m.port}>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#171717]">
                    {m.port}
                  </td>
                  <td className="px-4 py-2.5 text-[#312E81]">{m.providerModule}</td>
                  <td className="px-4 py-2.5 text-[#52525B]">
                    {m.consumers.join(", ")}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#71717A]">
                    {m.fallbackBean}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Searchable ADR 0001-0008 Cards */}
      <section className="min-w-0 space-y-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <BookOpen className="h-5 w-5 shrink-0 text-[#BF0000]" />
            <h2 className="text-lg font-bold text-[#171717]">
              Architecture Decision Records (ADR 0001–0008)
            </h2>
          </div>

          <label className="relative flex w-full items-center sm:w-auto">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#71717A]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ADRs (e.g. outbox, cookie, pgx)..."
              aria-label="Search ADRs"
              className="w-full rounded-xl border border-[#E5E2DC] bg-white py-1.5 pl-9 pr-3 text-xs text-[#171717] placeholder:text-[#71717A] focus:border-[#BF0000] focus:outline-none sm:w-64"
            />
          </label>
        </div>

        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          {filteredAdrs.map((adr) => (
            <article
              key={adr.id}
              className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs"
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className="shrink-0 rounded-full bg-[#BF0000]/10 px-2.5 py-0.5 text-xs font-bold text-[#BF0000]">
                  {adr.id}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {adr.status} · {adr.date}
                </span>
              </div>
              <h3 className="mt-2.5 break-words text-base font-bold text-[#171717]">
                {adr.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                {adr.context}
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[#171717]">
                {adr.decisions.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <p className="mt-3 border-t border-[#E5E2DC] pt-2.5 text-[11px] text-[#71717A]">
                <strong className="text-[#171717]">Outcome:</strong>{" "}
                {adr.consequences}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
