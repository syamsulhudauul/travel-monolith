package com.tabitravel.search;

import com.tabitravel.common.port.MoneyDto;

import java.math.BigDecimal;
import java.util.List;

public record HotelSearchItem(
        String hotelId,
        String slug,
        String name,
        String city,
        String prefecture,
        int starRating,
        BigDecimal guestRating,
        int reviewCount,
        String thumbnailUrl,
        List<String> amenities,
        MoneyDto lowestNightlyPrice,
        MoneyDto totalStayPrice,
        int availableRooms,
        String cancellationType,
        List<String> highlights
) {
}
