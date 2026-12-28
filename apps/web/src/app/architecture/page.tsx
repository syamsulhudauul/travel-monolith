"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  Compass,
  Database,
  ExternalLink,
  GitBranch,
  Network,
  TrendingUp,
} from "lucide-react";
import { BoundariesAndAdrs } from "@/components/architecture/BoundariesAndAdrs";
import { ErDiagramExplorer } from "@/components/architecture/ErDiagramExplorer";
import { FlowWalkthrough } from "@/components/architecture/FlowWalkthrough";
import { QualityScorecard } from "@/components/architecture/QualityScorecard";
import { SystemTopology } from "@/components/architecture/SystemTopology";
import { EXTERNAL_LINKS } from "@/lib/architecture-data";

type ArchitectureTab =
  | "topology"
  | "er"
  | "flows"
  | "boundaries"
  | "quality";

const TABS: {
  id: ArchitectureTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "topology", label: "Topology", icon: Network },
  { id: "er", label: "ER Diagram", icon: Database },
  { id: "flows", label: "Request Flows", icon: GitBranch },
  { id: "boundaries", label: "Boundaries & ADRs", icon: BookOpen },
  { id: "quality", label: "Quality & Roadmap", icon: TrendingUp },
];

export default function ArchitecturePage() {
  const [activeTab, setActiveTab] = useState<ArchitectureTab>("topology");

  return (
    <div className="mx-auto w-full max-w-[1840px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Hero Banner */}
      <section className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-8">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 flex-1 basis-[280px] max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#BF0000]/10 px-3 py-1 text-xs font-semibold text-[#BF0000]">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              Technical Reference &amp; Architecture
            </span>
            <h1 className="mt-3 break-words text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
              TabiTravel Modular Monolith &amp; Go Edge Architecture
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
              Interactive blueprint of the Java 25 / Spring Boot 3.5 modular
              monolith, PostgreSQL 16 (16 Flyway tables + 2 Go dedup tables),
              Redis singleflight cache, Redpanda outbox relay, and Go 1.27
              notification worker.
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <Link
              href={EXTERNAL_LINKS.opsLab}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#BF0000] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#990000]"
            >
              <Activity className="h-3.5 w-3.5 shrink-0" />
              Live /ops Scale Lab
            </Link>
            <a
              href={EXTERNAL_LINKS.trdPages}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-4 py-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-white"
            >
              GitHub Pages TRD
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
            </a>
          </div>
        </div>

        {/* Interactive Tab Switcher */}
        <div
          className="mt-6 flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap border-t border-[#E5E2DC] pt-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Architecture sections"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                  selected
                    ? "border-[#171717] bg-[#171717] text-white shadow-xs"
                    : "border-[#E5E2DC] bg-[#FAF9F7] text-[#52525B] hover:bg-white hover:text-[#171717]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Section */}
      <div className="mt-6 min-w-0">
        {activeTab === "topology" && <SystemTopology />}
        {activeTab === "er" && <ErDiagramExplorer />}
        {activeTab === "flows" && <FlowWalkthrough />}
        {activeTab === "boundaries" && <BoundariesAndAdrs />}
        {activeTab === "quality" && <QualityScorecard />}
      </div>
    </div>
  );
}
