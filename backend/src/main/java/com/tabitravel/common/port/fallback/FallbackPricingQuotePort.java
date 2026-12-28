package com.tabitravel.common.port.fallback;

import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public class FallbackPricingQuotePort implements PricingQuotePort {

    @Override
    public PricingQuoteResult calculateQuote(PricingQuoteRequest request) {
        String currency = request.currency() != null ? request.currency() : "JPY";
        MoneyDto zero = new MoneyDto("0", currency);
        return new PricingQuoteResult(
                UUID.randomUUID().toString(),
                zero,
                zero,
                zero,
                zero,
                BigDecimal.ONE,
                Instant.now(),
                null,
                null
        );
    }
}
