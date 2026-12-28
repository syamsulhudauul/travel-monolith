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
});
