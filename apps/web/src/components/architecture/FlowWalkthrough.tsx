"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Terminal,
} from "lucide-react";
import { REQUEST_FLOWS, type FlowStep } from "@/lib/architecture-data";

const TX_BADGE: Record<FlowStep["txBoundary"], string> = {
  NO_TX: "bg-zinc-100 text-[#171717] border-zinc-300",
  READ_ONLY_TX: "bg-emerald-50 text-emerald-800 border-emerald-200",
  SHORT_TX: "bg-indigo-50 text-[#312E81] border-indigo-200",
  OUT_OF_TX_IO: "bg-red-50 text-[#BF0000] border-red-200",
  KAFKA_ASYNC: "bg-amber-50 text-amber-800 border-amber-200",
};

export function FlowWalkthrough() {
  const [flowId, setFlowId] = useState<string>(REQUEST_FLOWS[0].id);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  const activeFlow =
    REQUEST_FLOWS.find((f) => f.id === flowId) ?? REQUEST_FLOWS[0];
  const activeStep = activeFlow.steps[stepIndex] ?? activeFlow.steps[0];

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setStepIndex((prev) =>
        prev + 1 < activeFlow.steps.length ? prev + 1 : 0,
      );
    }, 2400);
    return () => clearInterval(timer);
  }, [playing, activeFlow.steps.length]);

  const handleSelectFlow = (id: string) => {
    setFlowId(id);
    setStepIndex(0);
    setPlaying(false);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* 5 Flow Tabs */}
      <div
        className="flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:whitespace-normal sm:pb-0"
        role="tablist"
        aria-label="Request flow scenarios"
      >
        {REQUEST_FLOWS.map((flow) => {
          const selected = flow.id === activeFlow.id;
          return (
            <button
              key={flow.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleSelectFlow(flow.id)}
              className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                selected
                  ? "border-[#BF0000] bg-[#BF0000] text-white shadow-xs"
                  : "border-[#E5E2DC] bg-white text-[#52525B] hover:text-[#171717]"
              }`}
            >
              {flow.title}
            </button>
          );
        })}
      </div>

      {/* Flow Header + Stepper Controls */}
      <div className="min-w-0 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-4 border-b border-[#E5E2DC] pb-4">
          <div className="min-w-0 flex-1 basis-[260px]">
            <h2 className="break-words text-lg font-bold text-[#171717]">
              {activeFlow.title}
            </h2>
            <p className="mt-0.5 text-sm text-[#52525B]">
              {activeFlow.subtitle}
            </p>
            <p className="mt-2 inline-block max-w-full break-all rounded-md bg-[#FAF9F7] px-2.5 py-1 font-mono text-xs text-[#312E81]">
              {activeFlow.endpoint}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIndex((prev) => Math.max(0, prev - 1));
              }}
              disabled={stepIndex === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E2DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#FAF9F7] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E2DC] bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3F3F46]"
            >
              {playing ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Play
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIndex((prev) =>
                  Math.min(activeFlow.steps.length - 1, prev + 1),
                );
              }}
              disabled={stepIndex === activeFlow.steps.length - 1}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E2DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#FAF9F7] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Step Timeline Pills */}
        <div className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {activeFlow.steps.map((s, idx) => {
            const isCurrent = idx === stepIndex;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIndex(idx);
                }}
                className={`min-w-0 rounded-xl border p-3 text-left transition-all ${
                  isCurrent
                    ? "border-[#BF0000] bg-red-50/50 ring-1 ring-[#BF0000]/20"
                    : "border-[#E5E2DC] bg-[#FAF9F7] hover:bg-white"
                }`}
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span
                    className={`shrink-0 text-xs font-bold ${
                      isCurrent ? "text-[#BF0000]" : "text-[#71717A]"
                    }`}
                  >
                    Step {s.step}
                  </span>
                  <span
                    className={`truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TX_BADGE[s.txBoundary]}`}
                  >
                    {s.txBoundary}
                  </span>
                </div>
                <p className="mt-1.5 break-words text-xs font-semibold text-[#171717]">
                  {s.title}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Step Detail Card */}
        <div
          className="mt-6 min-w-0 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-4 sm:p-5"
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="break-words rounded-lg border border-[#BF0000]/30 bg-white px-3 py-1 text-xs font-bold text-[#BF0000]">
                {activeStep.caller}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#71717A]" />
              <span className="break-words rounded-lg border border-[#312E81]/30 bg-white px-3 py-1 text-xs font-bold text-[#312E81]">
                {activeStep.callee}
              </span>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold ${TX_BADGE[activeStep.txBoundary]}`}
            >
              TX Boundary: {activeStep.txBoundary}
            </span>
          </div>

          <h3 className="mt-4 break-words text-base font-bold text-[#171717]">
            Step {activeStep.step}: {activeStep.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">
            {activeStep.summary}
          </p>

          <div className="mt-4 min-w-0 rounded-xl border border-[#E5E2DC] bg-[#171717] p-3.5 text-xs text-zinc-100">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-[#BF0000]" />
              SQL / HTTP / Code Contract
            </div>
            <code className="block overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs text-emerald-300">
              {activeStep.snippet}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
