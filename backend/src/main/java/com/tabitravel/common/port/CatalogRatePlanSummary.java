package com.tabitravel.common.port;

import java.math.BigDecimal;

public record CatalogRatePlanSummary(
        String ratePlanId,
        String roomTypeId,
        String name,
        String boardType,
        String cancellationType,
        int freeCancelDaysBefore,
        int freeCancelCutoffHour,
        int partialRefundPercent,
        BigDecimal priceMultiplier,
        BigDecimal taxRate
) {
}
