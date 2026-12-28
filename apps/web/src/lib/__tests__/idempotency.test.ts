import { beforeEach, describe, expect, it } from "vitest";
import {
  clearIdempotencyKey,
  getOrCreateIdempotencyKey,
  rotateIdempotencyKey,
} from "../idempotency";

describe("idempotency key helper", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("returns the exact same UUID v4 across retries for the same intent", () => {
    const k1 = getOrCreateIdempotencyKey("confirm:bkg-123");
    const k2 = getOrCreateIdempotencyKey("confirm:bkg-123");
    expect(k1).toBe(k2);
    expect(k1).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it("rotates key when starting a new booking attempt and clears cleanly", () => {
    const k1 = getOrCreateIdempotencyKey("hold:htl-tokyo");
    const k2 = rotateIdempotencyKey("hold:htl-tokyo");
    expect(k2).not.toBe(k1);
    expect(getOrCreateIdempotencyKey("hold:htl-tokyo")).toBe(k2);

    clearIdempotencyKey("hold:htl-tokyo");
    const k3 = getOrCreateIdempotencyKey("hold:htl-tokyo");
    expect(k3).not.toBe(k2);
  });
});
