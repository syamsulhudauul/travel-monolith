package com.tabitravel.ops;

import java.time.LocalDate;
import java.util.List;

public record SimulateRaceResponse(
        String roomTypeId,
        LocalDate stayDate,
        String lockStrategy,
        int requested,
        int succeeded,
        int soldOut,
        int errors,
        int oversold,
        long durationMs,
        List<AttemptOutcome> outcomes
) {
    public record AttemptOutcome(
            int attempt,
            String status,
            String bookingReference,
            String errorCode
    ) {
    }
}
