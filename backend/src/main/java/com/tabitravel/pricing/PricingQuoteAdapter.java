package com.tabitravel.pricing;

import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

@Service
@Primary
public class PricingQuoteAdapter implements PricingQuotePort {

    private final PricingService pricingService;

    public PricingQuoteAdapter(PricingService pricingService) {
        this.pricingService = pricingService;
    }

    @Override
    public PricingQuoteResult calculateQuote(PricingQuoteRequest request) {
        return pricingService.calculateQuote(request);
    }
}
