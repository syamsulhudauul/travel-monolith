# ADR 0006: Money Value Object & Hotel-Local Timezone Cutoffs

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
Floating-point arithmetic (`float`/`double`) introduces rounding drift in multi-night taxes and FX conversions (`JPY`, `USD`, `IDR`). Additionally, free-cancellation cutoffs (e.g., "18:00 local hotel time, 2 days before check-in") must handle DST transitions accurately.

## Decision
1. Represent all monetary values as immutable `Money(BigDecimal amount, Currency currency)` with scale-normalized equality (`1.0 == 1.00`), explicit `RoundingMode.HALF_UP`, and `MoneyDto` serializing `amount` as an exact decimal string.
2. Snapshot FX rates (`FxSnapshot`) at quote/booking time (`fx_rate_applied`, `fx_captured_at`) so later FX fluctuations never alter an existing booking's total.
3. Compute cancellation cutoffs via `CancellationCutoffResolver` in the hotel's `ZoneId` (`Asia/Tokyo`, etc.), explicitly resolving DST overlaps with `withEarlierOffsetAtOverlap()` and converting to UTC `Instant` for deterministic comparisons against `Clock`.

## Consequences
- **Positive**: Zero floating-point drift; deterministic unit tests with fixed `Clock`; unambiguous DST behavior.
- **Negative**: Slightly more verbose DTO mapping (`MoneyDto` strings instead of JSON numbers).
