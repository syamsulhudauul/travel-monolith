package com.tabitravel.ops;

public record OpsMetricsSummary(
        long outboxPendingCount,
        long outboxFailedCount,
        double outboxOldestAgeSeconds,
        long activeHoldsCount,
        long confirmedBookingsCount,
        long cacheHits,
        long cacheMisses,
        int dbPoolActive,
        int dbPoolMax
) {
}
