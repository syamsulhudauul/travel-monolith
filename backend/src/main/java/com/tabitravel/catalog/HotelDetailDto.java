package com.tabitravel.catalog;

import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.review.ReviewDto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record HotelDetailDto(
        String hotelId,
        String slug,
        String name,
        String description,
        String city,
        String prefecture,
        String address,
        String timezone,
        int starRating,
        BigDecimal guestRating,
        int reviewCount,
        List<String> images,
        List<String> amenities,
        List<RoomTypeDetailDto> roomTypes,
        List<ReviewDto> recentReviews
) {
    public record RoomTypeDetailDto(
            String roomTypeId,
            String code,
            String name,
            String description,
            int maxGuests,
            String bedConfig,
            int sizeSqm,
            int availableRooms,
            List<RatePlanQuoteDto> ratePlans
    ) {
    }

    public record RatePlanQuoteDto(
            String ratePlanId,
            String name,
            String boardType,
            String cancellationType,
            Instant freeCancellationCutoffUtc,
            String freeCancellationCutoffHotelLocal,
            String hotelTimezone,
            List<NightlyPriceDto> nightlyBreakdown,
            MoneyDto subtotal,
            MoneyDto taxes,
            MoneyDto total,
            String fxRateApplied,
            Instant fxCapturedAt
    ) {
    }

    public record NightlyPriceDto(
            LocalDate date,
            MoneyDto price
    ) {
    }
}
