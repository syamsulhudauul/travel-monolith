"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  Flame,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { getOpsMetrics, simulateLastRoomRace } from "@/lib/api";
import type {
  LockStrategy,
  OpsMetricsSummaryResponse,
  SimulateRaceResponse,
} from "@/lib/types";

export default function OpsScaleLabPage() {
  const [metrics, setMetrics] = useState<OpsMetricsSummaryResponse | null>(
    null,
  );
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [concurrentRequests, setConcurrentRequests] = useState(10);
  const [lockStrategy, setLockStrategy] =
    useState<LockStrategy>("CONDITIONAL");
  const [running, setRunning] = useState(false);
  const [raceResult, setRaceResult] = useState<SimulateRaceResponse | null>(
    null,
  );

  const loadMetrics = useCallback(async () => {
    const res = await getOpsMetrics();
    setMetrics(res.data);
  }, []);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      void loadMetrics();
    }, 3000);
    return () => clearInterval(id);
  }, [autoRefresh, loadMetrics]);

  const handleRunRace = async () => {
    setRunning(true);
    try {
      const res = await simulateLastRoomRace({
        roomTypeId: "rt-lab-last-room",
        concurrentRequests,
        lockStrategy,
      });
      setRaceResult(res.data);
      await loadMetrics();
    } finally {
      setRunning(false);
    }
  };

  const cacheHitRatio = metrics
    ? metrics.cacheHits + metrics.cacheMisses > 0
      ? Math.round(
          (metrics.cacheHits / (metrics.cacheHits + metrics.cacheMisses)) * 100,
        )
      : 0
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#312E81]/10 px-3 py-1 text-xs font-semibold text-[#312E81]">
            <Activity className="h-3.5 w-3.5" />
            Engineering Telemetry &amp; Concurrency Lab
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
            Scale &amp; Last-Room Race Simulator
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E2DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717]">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-[#BF0000]"
            />
            Auto-refresh (3s)
          </label>
          <button
            type="button"
            onClick={() => void loadMetrics()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E2DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#FAF9F7]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Live Metric Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
        {[
          {
            label: "Outbox Pending",
            value: metrics ? String(metrics.outboxPendingCount) : "—",
            alert: false,
          },
          {
            label: "Outbox Failed",
            value: metrics ? String(metrics.outboxFailedCount) : "—",
            alert: Boolean(metrics && metrics.outboxFailedCount > 0),
          },
          {
            label: "Oldest Outbox Age",
            value: metrics ? `${metrics.outboxOldestAgeSeconds}s` : "—",
            alert: false,
          },
          {
            label: "Active Holds",
            value: metrics ? String(metrics.activeHoldsCount) : "—",
            alert: false,
          },
          {
            label: "Confirmed Bookings",
            value: metrics ? String(metrics.confirmedBookingsCount) : "—",
            alert: false,
          },
          {
            label: "Cache Hit Ratio",
            value: metrics ? `${cacheHitRatio}%` : "—",
            alert: false,
          },
          {
            label: "DB Pool Active",
            value: metrics
              ? `${metrics.dbPoolActive} / ${metrics.dbPoolMax}`
              : "—",
            alert: false,
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 shadow-2xs ${
              card.alert
                ? "border-red-300 bg-red-50"
                : "border-[#E5E2DC] bg-white"
            }`}
          >
            <div
              className={`text-[11px] font-medium uppercase tracking-wider ${
                card.alert ? "text-[#BF0000]" : "text-[#71717A]"
              }`}
            >
              {card.label}
            </div>
            <div
              className={`mt-2 font-mono text-2xl font-bold ${
                card.alert ? "text-[#BF0000]" : "text-[#171717]"
              }`}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Race Simulator */}
      <section className="mt-8 rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-6 border-b border-[#F3F1EC] pb-6 lg:flex-row lg:items-end">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#171717]">
              <Flame className="h-5 w-5 text-[#BF0000]" />
              Last-Room Concurrency Race Simulator
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52525B]">
              Fires N simultaneous booking hold attempts against{" "}
              <code className="rounded bg-[#FAF9F7] px-1.5 py-0.5 font-mono">
                rt-lab-last-room
              </code>{" "}
              (available = 1) to verify atomic lock behavior.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="concurrent-select"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#52525B]"
              >
                Concurrent Threads
              </label>
              <select
                id="concurrent-select"
                value={concurrentRequests}
                onChange={(e) => setConcurrentRequests(Number(e.target.value))}
                className="rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-xs font-semibold"
              >
                <option value={5}>5 Threads</option>
                <option value={10}>10 Threads</option>
                <option value={20}>20 Threads</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="strategy-select"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#52525B]"
              >
                Lock Strategy
              </label>
              <select
                id="strategy-select"
                value={lockStrategy}
                onChange={(e) =>
                  setLockStrategy(e.target.value as LockStrategy)
                }
                className="rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-xs font-semibold"
              >
                <option value="CONDITIONAL">CONDITIONAL (Atomic UPDATE)</option>
                <option value="PESSIMISTIC">PESSIMISTIC (SELECT FOR UPDATE)</option>
              </select>
            </div>

            <button
              type="button"
              disabled={running}
              onClick={() => void handleRunRace()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#BF0000] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#990000] disabled:opacity-50"
            >
              <Database className="h-4 w-4" />
              {running ? "Running Race..." : "Run Race Simulation"}
            </button>
          </div>
        </div>

        {raceResult && (
          <div className="mt-6 space-y-5">
            <div
              className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 ${
                raceResult.oversold === 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : "border-red-200 bg-red-50 text-red-950"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {raceResult.oversold === 0 ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                ) : (
                  <Flame className="h-5 w-5 text-[#BF0000]" />
                )}
                <span className="text-sm font-bold">
                  {raceResult.oversold > 0
                    ? `OVERSOLD DETECTED (${raceResult.oversold})`
                    : "0 OVERSOLD"}{" "}
                  — {raceResult.succeeded} WINNER / {raceResult.soldOut} SOLD_OUT
                </span>
              </div>
              <div className="font-mono text-xs font-semibold">
                {raceResult.lockStrategy} · {raceResult.durationMs} ms
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {raceResult.outcomes.map((o) => (
                <div
                  key={o.attempt}
                  className={`rounded-xl border px-3 py-2.5 text-xs ${
                    o.status === "SUCCEEDED"
                      ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-900"
                      : "border-[#E5E2DC] bg-[#FAF9F7] text-[#52525B]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono">Thread #{o.attempt}</span>
                    {o.status === "SUCCEEDED" && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px]">
                    {o.status === "SUCCEEDED"
                      ? `WINNER (${o.bookingReference ?? "OK"})`
                      : o.errorCode ?? "SOLD_OUT"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
