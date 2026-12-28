package com.tabitravel.pricing;

import com.tabitravel.common.port.MoneyDto;

import java.time.Instant;

public record QuoteValidateResponse(
        String quoteId,
        boolean valid,
        boolean priceChanged,
        MoneyDto previousTotal,
        MoneyDto currentTotal,
        MoneyDto discount,
        String promoApplied,
        boolean availabilityOk,
        Instant freeCancellationCutoffUtc,
        String termsSummary,
        Instant expiresAt
) {
}
