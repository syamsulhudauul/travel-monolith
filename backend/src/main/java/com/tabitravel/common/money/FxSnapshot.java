package com.tabitravel.common.money;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Currency;
import java.util.Objects;

/**
 * Immutable FX rate snapshot captured at quote or booking time.
 */
public record FxSnapshot(
        Currency targetCurrency,
        BigDecimal rateFromJpy,
        int targetScale,
        Instant capturedAt
) {
    private static final Currency JPY = Currency.getInstance("JPY");

    public FxSnapshot {
        Objects.requireNonNull(targetCurrency, "targetCurrency must not be null");
        Objects.requireNonNull(rateFromJpy, "rateFromJpy must not be null");
        Objects.requireNonNull(capturedAt, "capturedAt must not be null");
        if (rateFromJpy.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("rateFromJpy must be positive");
        }
        if (targetScale < 0) {
            throw new IllegalArgumentException("targetScale must be non-negative");
        }
    }

    public Money convertFromJpy(Money jpyAmount) {
        Objects.requireNonNull(jpyAmount, "jpyAmount must not be null");
        if (!JPY.equals(jpyAmount.currency())) {
            throw new IllegalArgumentException("Expected JPY input, got " + jpyAmount.currency().getCurrencyCode());
        }
        BigDecimal converted = jpyAmount.amount()
                .multiply(rateFromJpy)
                .setScale(targetScale, RoundingMode.HALF_UP);
        return Money.of(converted, targetCurrency);
    }
}
