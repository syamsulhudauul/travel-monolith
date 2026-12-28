import { beforeEach, describe, expect, it } from "vitest";
import {
  mockCreateHold,
  mockSearchHotels,
  mockSimulateLastRoomRace,
  resetMockStoreForTests,
} from "../mock-api";

describe("mock-api resilient fallback", () => {
  beforeEach(() => {
    resetMockStoreForTests();
  });

  it("serves all 8 Japanese hotels and tracks cache HIT/MISS", async () => {
    const first = await mockSearchHotels({ currency: "JPY", size: 10 });
    expect(first.totalElements).toBe(8);
    expect(first.cacheStatus).toBe("MISS");

    const second = await mockSearchHotels({ currency: "JPY", size: 10 });
    expect(second.cacheStatus).toBe("HIT");
  });

  it("simulates last-room race with exactly 1 winner and 0 oversold", async () => {
    const res = await mockSimulateLastRoomRace({
      roomTypeId: "rt-lab-last-room",
      concurrentRequests: 10,
      lockStrategy: "CONDITIONAL",
    });
    expect(res.requested).toBe(10);
    expect(res.succeeded).toBe(1);
    expect(res.soldOut).toBe(9);
    expect(res.oversold).toBe(false);
    expect(res.outcomes).toHaveLength(10);
  });

  it("replays duplicate hold requests with identical Idempotency-Key", async () => {
    const payload = {
      hotelId: "htl-tokyo-shinjuku",
      roomTypeId: "rt-lab-last-room",
      ratePlanId: "rp-free-breakfast",
      checkIn: "2027-01-10",
      checkOut: "2027-01-12",
      rooms: 1,
      guests: 2,
      currency: "JPY" as const,
      expectedTotalAmount: "68000",
      guestName: "Kenji Takahashi",
      guestEmail: "guest@tabitravel.jp",
    };

    const first = await mockCreateHold(payload, "idem-key-001");
    expect(first.meta.replayed).toBe(false);

    const replay = await mockCreateHold(payload, "idem-key-001");
    expect(replay.meta.replayed).toBe(true);
    expect(replay.data.bookingId).toBe(first.data.bookingId);
  });
});
