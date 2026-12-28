package com.tabitravel.search;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record HotelSearchQuery(
        String city,
        String prefecture,
        LocalDate checkIn,
        LocalDate checkOut,
        int guests,
        int rooms,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        BigDecimal minRating,
        List<String> amenities,
        String cancellationType,
        String currency,
        SearchSort sort,
        int page,
        int size
) {
}
