package com.tabitravel.common.port;

public record CatalogRoomSummary(
        String roomTypeId,
        String hotelId,
        String code,
        String name,
        String description,
        int maxGuests,
        String bedConfig,
        int sizeSqm,
        int totalRooms,
        boolean isLabRoom
) {
}
