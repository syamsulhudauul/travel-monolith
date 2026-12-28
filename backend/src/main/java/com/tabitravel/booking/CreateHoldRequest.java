package com.tabitravel.booking;

import com.tabitravel.inventory.LockStrategy;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record CreateHoldRequest(
        @NotBlank String hotelId,
        @NotBlank String roomTypeId,
        @NotBlank String ratePlanId,
        @NotNull LocalDate checkIn,
        @NotNull LocalDate checkOut,
        @Min(1) int rooms,
        @Min(1) int guests,
        @NotBlank String currency,
        String promoCode,
        @NotBlank String expectedTotalAmount,
        @NotBlank String guestName,
        @NotBlank @Email String guestEmail,
        LockStrategy lockStrategy
) {
}
