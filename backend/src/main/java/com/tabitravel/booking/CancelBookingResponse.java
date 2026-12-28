package com.tabitravel.booking;

import com.tabitravel.common.port.MoneyDto;

import java.time.Instant;

public record CancelBookingResponse(
        BookingDto booking,
        CancellationDecisionDto cancellationDecision
) {
    public record CancellationDecisionDto(
            String outcome,
            MoneyDto refundAmount,
            MoneyDto penaltyAmount,
            String reason,
            Instant evaluatedAtUtc
    ) {
    }
}
