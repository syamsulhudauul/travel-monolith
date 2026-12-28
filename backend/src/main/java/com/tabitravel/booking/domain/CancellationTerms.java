package com.tabitravel.booking.domain;

import java.time.Instant;
import java.util.Objects;

public record CancellationTerms(
        String cancellationType,
        Instant freeCancellationCutoffUtc,
        int partialRefundPercent
) {
    public CancellationTerms {
        Objects.requireNonNull(cancellationType, "cancellationType must not be null");
        if (partialRefundPercent < 0 || partialRefundPercent > 100) {
            throw new IllegalArgumentException("partialRefundPercent must be in [0, 100]");
        }
    }
}
