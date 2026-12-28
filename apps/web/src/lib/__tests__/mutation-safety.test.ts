import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  IndeterminateMutationError,
  confirmBooking,
  createHold,
  getApiMode,
  normalizeApiBaseUrl,
  setApiMode,
} from "../api";
import { clearSession, storeSession } from "../auth";
import { mockListBookings, resetMockStoreForTests } from "../mock-api";

describe("mutation safety and bearer auth headers", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetMockStoreForTests();
    clearSession();
    setApiMode("live");
    storeSession({
      token: "jwt-test-token-123",
      userId: "usr-ari",
      email: "ari@example.com",
      name: "Ari Pratama",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearSession();
    setApiMode("live");
    vi.restoreAllMocks();
  });

  it("throws IndeterminateMutationError on AbortError during createHold without falling back to demo", async () => {
    const fetchMock = vi.fn().mockRejectedValue(
      new DOMException("The operation was aborted.", "AbortError"),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const idemKey = "hold-idem-key-001";
    let caught: unknown;
    try {
      await createHold(
        {
          hotelId: "htl-tokyo-shinjuku",
          roomTypeId: "rt-lab-last-room",
          ratePlanId: "rp-free-breakfast",
          checkIn: "2027-02-10",
          checkOut: "2027-02-12",
          rooms: 1,
          guests: 2,
          currency: "JPY",
          expectedTotalAmount: "68000",
          guestName: "Ari Pratama",
          guestEmail: "ari@example.com",
        },
        idemKey,
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IndeterminateMutationError);
    const indeterminate = caught as IndeterminateMutationError;
    expect(indeterminate.code).toBe("NETWORK_UNCERTAIN");
    expect(indeterminate.operation).toBe("createHold");
    expect(indeterminate.idempotencyKey).toBe(idemKey);

    expect(getApiMode()).toBe("live");
    const mockBookings = await mockListBookings("ari@example.com");
    expect(mockBookings.items).toHaveLength(0);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer jwt-test-token-123");
    expect(headers["Idempotency-Key"]).toBe(idemKey);
    expect(headers["X-Caller-Id"]).toBeUndefined();
  });

  it("throws IndeterminateMutationError on AbortError during confirmBooking without mutating mock store", async () => {
    const fetchMock = vi.fn().mockRejectedValue(
      new DOMException("The operation was aborted.", "AbortError"),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const idemKey = "confirm-idem-key-002";
    let caught: unknown;
    try {
      await confirmBooking(
        "bkg-live-123",
        {
          expectedVersion: 1,
          paymentMethodToken: "tok_visa_4242_jpy",
          simulatePaymentOutcome: "SUCCESS",
        },
        idemKey,
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IndeterminateMutationError);
    const indeterminate = caught as IndeterminateMutationError;
    expect(indeterminate.code).toBe("NETWORK_UNCERTAIN");
    expect(indeterminate.operation).toBe("confirmBooking");
    expect(indeterminate.idempotencyKey).toBe(idemKey);
    expect(getApiMode()).toBe("live");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer jwt-test-token-123");
    expect(headers["Idempotency-Key"]).toBe(idemKey);
    expect(headers["X-Caller-Id"]).toBeUndefined();
  });

  it("normalizes API base URL by stripping trailing slashes and /api/v1", () => {
    expect(normalizeApiBaseUrl(undefined)).toBe("http://localhost:8080");
    expect(normalizeApiBaseUrl("http://localhost:8080/")).toBe(
      "http://localhost:8080",
    );
    expect(normalizeApiBaseUrl("http://localhost:8080/api/v1")).toBe(
      "http://localhost:8080",
    );
    expect(normalizeApiBaseUrl("http://localhost:8080/api/v1/")).toBe(
      "http://localhost:8080",
    );
  });
});
