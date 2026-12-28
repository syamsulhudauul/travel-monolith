package com.tabitravel.search;

import java.util.List;

public record HotelSearchResponse(
        List<HotelSearchItem> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        String cacheStatus,
        int searchLatencyMs
) {
}
