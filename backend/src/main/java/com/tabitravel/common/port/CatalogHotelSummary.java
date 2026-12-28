package com.tabitravel.common.port;

import java.math.BigDecimal;
import java.util.List;

public record CatalogHotelSummary(
        String hotelId,
        String slug,
        String name,
        String city,
        String prefecture,
        String timezone,
        int starRating,
        BigDecimal guestRating,
        int reviewCount,
        String thumbnailUrl,
        List<String> amenities,
        List<String> highlights
) {
}
