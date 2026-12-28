package com.tabitravel.booking;

import com.tabitravel.common.port.MoneyDto;

import java.time.Instant;
import java.time.LocalDate;

public record BookingDto(
        String bookingId,
        String bookingReference,
        String hotelId,
        String hotelName,
        String roomTypeId,
        String roomTypeName,
        String ratePlanId,
        String ratePlanName,
        LocalDate checkIn,
        LocalDate checkOut,
        int roomsCount,
        int guestsCount,
        String status,
        String guestName,
        String guestEmail,
        MoneyDto total,
        String fxRateApplied,
        String cancellationType,
        Instant freeCancellationCutoffUtc,
        Instant holdExpiresAt,
        long version,
        String paymentAttemptId,
        Instant createdAt,
        Instant updatedAt
) {
}
