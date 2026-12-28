package com.tabitravel.common.port;

import java.time.LocalDate;

public record PricingQuoteRequest(
        String hotelId,
        String roomTypeId,
        String ratePlanId,
        LocalDate checkIn,
        LocalDate checkOut,
        int rooms,
        int guests,
        String currency,
        String promoCode
) {
}
