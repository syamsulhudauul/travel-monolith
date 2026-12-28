package com.tabitravel.pricing;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record QuoteValidateRequest(
        @NotBlank String hotelId,
        @NotBlank String roomTypeId,
        @NotBlank String ratePlanId,
        @NotNull LocalDate checkIn,
        @NotNull LocalDate checkOut,
        @Min(1) int rooms,
        @Min(1) int guests,
        @NotBlank String currency,
        String promoCode,
        String expectedTotalAmount
) {
}
