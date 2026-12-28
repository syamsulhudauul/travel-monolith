"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  ExternalLink,
  ListChecks,
  TrendingUp,
} from "lucide-react";
import {
  EXTERNAL_LINKS,
  PHASE2_BACKLOG,
  REVIEW_SCORECARD,
} from "@/lib/architecture-data";

export function QualityScorecard() {
  const p1Items = PHASE2_BACKLOG.filter((i) => i.priority === "P1");
  const p2Items = PHASE2_BACKLOG.filter((i) => i.priority === "P2");

  return (
    <div className="min-w-0 space-y-8">
      {/* Review #1 -> #2 -> #3 Scorecard */}
      <section className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <TrendingUp className="h-5 w-5 shrink-0 text-[#BF0000]" />
            <h2 className="break-words text-lg font-bold text-[#171717]">
              Engineering Review Progression (Review #1 → #2 → #3)
            </h2>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Link
              href={EXTERNAL_LINKS.opsLab}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#BF0000] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#990000]"
            >
              <Activity className="h-3.5 w-3.5" />
              Open Live /ops Race Lab
            </Link>
            <a
              href={EXTERNAL_LINKS.trdPages}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-white"
            >
              Standalone TRD WebView
              <ExternalLink className="h-3.5 w-3.5 text-[#71717A]" />
            </a>
          </div>
        </div>

        <div className="mt-5 grid min-w-0 gap-4 md:grid-cols-3">
          {REVIEW_SCORECARD.map((entry) => (
            <div
              key={entry.reviewRound}
              className="min-w-0 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#BF0000]">
                  {entry.reviewRound}
                </span>
                <span className="rounded-full bg-[#171717] px-2.5 py-0.5 text-xs font-bold text-white">
                  {entry.overallScore}/100
                </span>
              </div>
              <h3 className="mt-2 text-sm font-bold text-[#171717]">
                {entry.milestone}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#71717A]">{entry.date}</p>

              {/* Score Bars */}
              <div className="mt-3 space-y-2 text-xs">
                {[
                  { label: "Security", score: entry.securityScore },
                  { label: "Concurrency", score: entry.concurrencyScore },
                  { label: "Reliability", score: entry.reliabilityScore },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#52525B]">{bar.label}</span>
                      <span className="font-semibold text-[#171717]">
                        {bar.score}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E2DC]">
                      <div
                        className="h-full rounded-full bg-[#BF0000]"
                        style={{ width: `${bar.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-3 break-words rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#312E81]">
                {entry.testSummary}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#52525B]">
                {entry.keyOutcome}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Phase 2 Backlog Checklist (5 P1, 2 P2) */}
      <section className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <ListChecks className="h-5 w-5 shrink-0 text-[#312E81]" />
            <h2 className="break-words text-lg font-bold text-[#171717]">
              Phase 2 / Phase 3 Scaling &amp; Verification Backlog
            </h2>
          </div>
          <span className="shrink-0 text-xs font-semibold text-[#71717A]">
            {p1Items.length} P1 · {p2Items.length} P2
          </span>
        </div>

        <div className="mt-4 min-w-0 space-y-2.5">
          {PHASE2_BACKLOG.map((item) => (
            <div
              key={item.id}
              className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-4"
            >
              <div className="flex min-w-0 flex-1 basis-[240px] items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#71717A]" />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        item.priority === "P1"
                          ? "bg-[#BF0000] text-white"
                          : "bg-[#312E81] text-white"
                      }`}
                    >
                      {item.priority}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#52525B] ring-1 ring-[#E5E2DC]">
                      {item.area}
                    </span>
                    <h3 className="break-words text-sm font-bold text-[#171717]">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-[#52525B]">{item.detail}</p>
                </div>
              </div>

              <span className="shrink-0 rounded-full border border-[#E5E2DC] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#52525B]">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
