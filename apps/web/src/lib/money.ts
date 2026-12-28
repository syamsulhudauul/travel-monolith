import type { CurrencyCode, MoneyDto } from "./types";

const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  JPY: 0,
  IDR: 0,
  USD: 2,
};

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  JPY: "ja-JP",
  USD: "en-US",
  IDR: "id-ID",
};

/**
 * Parses a decimal string into scaled integer minor units (10^-4 precision)
 * to avoid IEEE-754 floating-point drift during exact comparisons.
 */
export function parseExactMinorUnits(amount: string): bigint {
  const trimmed = amount.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid decimal amount: "${amount}"`);
  }
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [intPart, fracPart = ""] = unsigned.split(".");
  const paddedFrac = (fracPart + "0000").slice(0, 4);
  const value = BigInt(intPart) * 10000n + BigInt(paddedFrac);
  return negative ? -value : value;
}

export function moneyEquals(a: MoneyDto, b: MoneyDto): boolean {
  if (a.currency !== b.currency) return false;
  return parseExactMinorUnits(a.amount) === parseExactMinorUnits(b.amount);
}

export function compareMoneyAmounts(a: string, b: string): number {
  const ua = parseExactMinorUnits(a);
  const ub = parseExactMinorUnits(b);
  if (ua < ub) return -1;
  if (ua > ub) return 1;
  return 0;
}

export function formatMoney(money: MoneyDto): string {
  const decimals = CURRENCY_DECIMALS[money.currency];
  const locale = CURRENCY_LOCALES[money.currency];
  const numeric = Number(money.amount);
  if (!Number.isFinite(numeric)) {
    return `${money.currency} ${money.amount}`;
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(numeric);
}

const FX_FROM_JPY: Record<CurrencyCode, number> = {
  JPY: 1,
  USD: 0.0065,
  IDR: 105,
};

export function convertFromJpyString(
  jpyAmount: string,
  targetCurrency: CurrencyCode,
): MoneyDto {
  const jpy = Number(jpyAmount);
  const rate = FX_FROM_JPY[targetCurrency];
  const converted = jpy * rate;
  const decimals = CURRENCY_DECIMALS[targetCurrency];
  return {
    amount:
      decimals === 0
        ? String(Math.round(converted))
        : converted.toFixed(decimals),
    currency: targetCurrency,
  };
}

export function getFxSnapshotLabel(currency: CurrencyCode): string {
  if (currency === "JPY") return "1 JPY = 1.00 JPY (Base Currency)";
  if (currency === "USD") return "1 JPY = 0.0065 USD (Locked at Quote)";
  return "1 JPY = 105.00 IDR (Locked at Quote)";
}
