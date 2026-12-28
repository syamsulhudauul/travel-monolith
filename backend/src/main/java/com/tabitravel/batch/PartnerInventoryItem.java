package com.tabitravel.batch;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PartnerInventoryItem(
        String cursor,
        String hotelId,
        String roomTypeId,
        LocalDate stayDate,
        int totalRooms,
        BigDecimal nightlyRateJpy
) {
}
