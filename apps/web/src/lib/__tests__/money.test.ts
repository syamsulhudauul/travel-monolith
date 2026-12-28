import { describe, expect, it } from "vitest";
import {
  compareMoneyAmounts,
  convertFromJpyString,
  formatMoney,
  getFxSnapshotLabel,
  moneyEquals,
  parseExactMinorUnits,
} from "../money";

describe("money utilities", () => {
  it("parses decimal strings into exact scaled minor units without float drift", () => {
    expect(parseExactMinorUnits("0.1") + parseExactMinorUnits("0.2")).toBe(
      parseExactMinorUnits("0.3"),
    );
    expect(compareMoneyAmounts("34000.00", "34000")).toBe(0);
    expect(
      moneyEquals(
        { amount: "199.90", currency: "USD" },
        { amount: "199.9", currency: "USD" },
      ),
    ).toBe(true);
    expect(
      moneyEquals(
        { amount: "199.90", currency: "USD" },
        { amount: "199.90", currency: "JPY" },
      ),
    ).toBe(false);
  });

  it("formats JPY, USD, and IDR cleanly", () => {
    expect(formatMoney({ amount: "34000", currency: "JPY" })).toMatch(/34,000/);
    expect(formatMoney({ amount: "221.50", currency: "USD" })).toBe("$221.50");
    expect(formatMoney({ amount: "3570000", currency: "IDR" })).toMatch(
      /3\.570\.000/,
    );
  });

  it("converts JPY amounts and provides FX snapshot labels", () => {
    const usd = convertFromJpyString("10000", "USD");
    expect(usd.currency).toBe("USD");
    expect(usd.amount).toBe("65.00");

    const idr = convertFromJpyString("10000", "IDR");
    expect(idr.currency).toBe("IDR");
    expect(idr.amount).toBe("1050000");

    expect(getFxSnapshotLabel("JPY")).toContain("Base Currency");
    expect(getFxSnapshotLabel("USD")).toContain("0.0065 USD");
    expect(getFxSnapshotLabel("IDR")).toContain("105.00 IDR");
  });
});
