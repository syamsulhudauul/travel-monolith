import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ArchitecturePage from "@/app/architecture/page";
import { ER_TABLES, TOPOLOGY_NODES } from "@/lib/architecture-data";

describe("ArchitecturePage", () => {
  it("renders hero banner, switches tabs, inspects topology & ER tables, and steps through flows", () => {
    render(<ArchitecturePage />);

    // Hero & initial Topology tab
    expect(
      screen.getByRole("heading", {
        name: /TabiTravel Modular Monolith & Go Edge Architecture/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Spring Boot Modular Monolith/i }),
    ).toBeInTheDocument();

    // Click a topology node and assert inspector updates
    fireEvent.click(
      screen.getByRole("button", {
        name: /Inspect Go 1\.27 Notification Worker/i,
      }),
    );
    expect(
      screen.getByRole("heading", { name: /Go 1\.27 Notification Worker/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/services\/notification-worker\/internal\/dedup\/postgres_store\.go/i),
    ).toBeInTheDocument();

    // Switch to ER Diagram tab and assert all 18 tables are tracked
    expect(ER_TABLES).toHaveLength(18);
    expect(TOPOLOGY_NODES).toHaveLength(9);

    fireEvent.click(screen.getByRole("tab", { name: /ER Diagram/i }));
    expect(
      screen.getByRole("heading", { name: /room_inventory/i }),
    ).toBeInTheDocument();

    // Click notification_dedup ER table and assert its columns render
    fireEvent.click(
      screen.getByRole("button", { name: /Inspect table notification_dedup/i }),
    );
    expect(
      screen.getByRole("heading", { name: /notification_dedup/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("provider_msg_id")).toBeInTheDocument();
    expect(screen.getByText("TIMESTAMPTZ")).toBeInTheDocument();

    // Switch to Request Flows tab and step through a flow
    fireEvent.click(screen.getByRole("tab", { name: /Request Flows/i }));
    expect(
      screen.getByRole("heading", {
        name: /Step 1: Compute canonical cache key/i,
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(
      screen.getByRole("heading", {
        name: /Step 2: Probe Redis \/ InMemorySearchCache/i,
      }),
    ).toBeInTheDocument();

    // Switch flow tab to Last-Room Hold
    fireEvent.click(screen.getByRole("tab", { name: /2\. Last-Room Hold/i }));
    expect(
      screen.getByRole("heading", {
        name: /Step 1: Authenticate caller & check Idempotency-Key/i,
      }),
    ).toBeInTheDocument();

    // Switch to Boundaries & ADRs tab
    fireEvent.click(screen.getByRole("tab", { name: /Boundaries & ADRs/i }));
    expect(
      screen.getByRole("heading", { name: /ArchUnit Module Boundary Rules/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("ADR 0008")).toBeInTheDocument();

    // Switch to Quality & Roadmap tab
    fireEvent.click(screen.getByRole("tab", { name: /Quality & Roadmap/i }));
    expect(
      screen.getByRole("heading", {
        name: /Engineering Review Progression/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("97/100")).toBeInTheDocument();
  });

  it("supports zoom toolbar, fullscreen toggle with Escape exit, and quick table picker", () => {
    render(<ArchitecturePage />);

    // Topology zoom controls
    const topoZoomIn = screen.getByRole("button", {
      name: /Zoom in System Topology/i,
    });
    const topoZoomOut = screen.getByRole("button", {
      name: /Zoom out System Topology/i,
    });
    const topoZoomReset = screen.getByRole("button", {
      name: /Reset zoom for System Topology/i,
    });

    expect(topoZoomReset).toHaveTextContent("100%");
    fireEvent.click(topoZoomIn);
    expect(topoZoomReset).toHaveTextContent("125%");
    fireEvent.click(topoZoomOut);
    expect(topoZoomReset).toHaveTextContent("100%");

    // Topology fullscreen toggle + Escape key exit
    const topoFsEnter = screen.getByRole("button", {
      name: /Enter fullscreen System Topology/i,
    });
    fireEvent.click(topoFsEnter);
    expect(
      screen.getByRole("button", { name: /Exit fullscreen System Topology/i }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.getByRole("button", { name: /Enter fullscreen System Topology/i }),
    ).toBeInTheDocument();

    // Switch to ER Diagram tab and test Quick Table Picker + ER zoom/fullscreen
    fireEvent.click(screen.getByRole("tab", { name: /ER Diagram/i }));

    const quickPicker = screen.getByRole("group", {
      name: /Quick table picker/i,
    });
    expect(quickPicker).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "notification_cancelled_bookings" }),
    );
    expect(
      screen.getByRole("heading", { name: /notification_cancelled_bookings/i }),
    ).toBeInTheDocument();

    // ER zoom & fullscreen toggle
    fireEvent.click(
      screen.getByRole("button", { name: /Zoom in ER Diagram/i }),
    );
    expect(
      screen.getByRole("button", { name: /Reset zoom for ER Diagram/i }),
    ).toHaveTextContent("125%");

    fireEvent.click(
      screen.getByRole("button", { name: /Enter fullscreen ER Diagram/i }),
    );
    const exitErFs = screen.getByRole("button", {
      name: /Exit fullscreen ER Diagram/i,
    });
    expect(exitErFs).toBeInTheDocument();
    fireEvent.click(exitErFs);
    expect(
      screen.getByRole("button", { name: /Enter fullscreen ER Diagram/i }),
    ).toBeInTheDocument();
  });

  it("renders routed SVG path connectors, arrowhead/crow's-foot markers, and legends", () => {
    const { container } = render(<ArchitecturePage />);

    // System Topology routed edges, arrowhead markers, and legend
    const topoSvg = screen.getByRole("img", {
      name: /TabiTravel interactive system topology diagram/i,
    });
    const topoEdgeLayer = topoSvg.querySelector('[data-layer="topology-edges"]');
    expect(topoEdgeLayer).not.toBeNull();
    const topoPaths = topoEdgeLayer?.querySelectorAll("path") ?? [];
    expect(topoPaths.length).toBeGreaterThanOrEqual(9);
    expect(topoSvg.querySelectorAll("defs marker").length).toBeGreaterThanOrEqual(2);
    expect(topoSvg.querySelector("defs filter feDropShadow")).not.toBeNull();
    expect(
      screen.getByText(/Sync \(HTTPS \/ JDBC \/ RESP\)/i),
    ).toBeInTheDocument();

    // Switch to ER Diagram and assert routed FK paths, crow's-foot markers, and legend
    fireEvent.click(screen.getByRole("tab", { name: /ER Diagram/i }));

    const erSvg = screen.getByRole("img", {
      name: /Entity Relationship diagram for 18 TabiTravel tables/i,
    });
    const erEdgeLayer = erSvg.querySelector('[data-layer="er-edges"]');
    expect(erEdgeLayer).not.toBeNull();
    const erPaths = erEdgeLayer?.querySelectorAll("path") ?? [];
    expect(erPaths.length).toBeGreaterThanOrEqual(14);
    expect(erSvg.querySelectorAll("defs marker").length).toBeGreaterThanOrEqual(6);
    expect(erSvg.querySelector("defs filter feDropShadow")).not.toBeNull();
    expect(
      screen.getByText(/FK Relation \(1:N crow's-foot\)/i),
    ).toBeInTheDocument();

    // Ensure unique SVG marker IDs across the DOM
    const markerIds = Array.from(container.querySelectorAll("marker")).map((m) =>
      m.getAttribute("id"),
    );
    expect(new Set(markerIds).size).toBe(markerIds.length);
  });
});
