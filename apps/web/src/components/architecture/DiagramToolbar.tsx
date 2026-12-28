"use client";

import React from "react";
import { Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";

interface DiagramToolbarProps {
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  isFullscreen: boolean;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomIn: () => void;
  onToggleFullscreen: () => void;
  diagramLabel: string;
}

export function DiagramToolbar({
  zoom,
  minZoom = 0.75,
  maxZoom = 1.75,
  isFullscreen,
  onZoomOut,
  onZoomReset,
  onZoomIn,
  onToggleFullscreen,
  diagramLabel,
}: DiagramToolbarProps) {
  const pct = Math.round(zoom * 100);

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="toolbar"
      aria-label={`${diagramLabel} zoom and fullscreen controls`}
    >
      <div className="inline-flex items-center rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] p-0.5">
        <button
          type="button"
          onClick={onZoomOut}
          disabled={zoom <= minZoom}
          aria-label={`Zoom out ${diagramLabel}`}
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ZoomOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Zoom −</span>
        </button>

        <button
          type="button"
          onClick={onZoomReset}
          aria-label={`Reset zoom for ${diagramLabel}`}
          className="h-7 rounded-md px-2 font-mono text-xs font-semibold text-[#52525B] transition-colors hover:bg-white hover:text-[#171717]"
        >
          {pct}%
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          disabled={zoom >= maxZoom}
          aria-label={`Zoom in ${diagramLabel}`}
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ZoomIn className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Zoom +</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleFullscreen}
        aria-label={
          isFullscreen
            ? `Exit fullscreen ${diagramLabel}`
            : `Enter fullscreen ${diagramLabel}`
        }
        aria-pressed={isFullscreen}
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
          isFullscreen
            ? "border-[#171717] bg-[#171717] text-white hover:bg-[#3F3F46]"
            : "border-[#E5E2DC] bg-white text-[#171717] hover:bg-[#FAF9F7]"
        }`}
      >
        {isFullscreen ? (
          <>
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Exit Fullscreen</span>
          </>
        ) : (
          <>
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Fullscreen</span>
          </>
        )}
      </button>
    </div>
  );
}
