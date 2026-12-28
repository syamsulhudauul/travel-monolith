package com.tabitravel.common.port;

import java.math.BigDecimal;
import java.time.Instant;

public record PricingQuoteResult(
        String quoteId,
        MoneyDto subtotal,
        MoneyDto taxes,
        MoneyDto discount,
        MoneyDto total,
        BigDecimal fxRateApplied,
        Instant fxCapturedAt,
        String promoApplied,
        Instant freeCancellationCutoffUtc
) {
}
