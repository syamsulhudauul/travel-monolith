import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SearchCard } from "@/components/SearchCard";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe("SearchCard", () => {
  it("validates check-out date is after check-in date and submits valid searches", () => {
    const onSubmit = vi.fn();
    render(
      <SearchCard
        initialCity="Kyoto"
        initialCheckIn="2027-02-10"
        initialCheckOut="2027-02-08"
        onSearchSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /search stays/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      /check-out date must be after check-in date/i,
    );
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/check-out/i), {
      target: { value: "2027-02-12" },
    });
    fireEvent.click(screen.getByRole("button", { name: /search stays/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      city: "Kyoto",
      checkIn: "2027-02-10",
      checkOut: "2027-02-12",
      rooms: 1,
      guests: 2,
    });
  });
});
