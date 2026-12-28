package com.tabitravel.common.port;

public interface PricingQuotePort {

    PricingQuoteResult calculateQuote(PricingQuoteRequest request);
}
