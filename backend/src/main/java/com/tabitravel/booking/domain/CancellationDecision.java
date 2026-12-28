package com.tabitravel.booking.domain;

import com.tabitravel.common.money.Money;

import java.time.Instant;
import java.util.Objects;

public sealed interface CancellationDecision permits CancellationDecision.Refund, CancellationDecision.Denied {

    Instant evaluatedAt();

    String reason();

    record Refund(
            Money refundAmount,
            Money penaltyAmount,
            String reason,
            Instant evaluatedAt
    ) implements CancellationDecision {
        public Refund {
            Objects.requireNonNull(refundAmount, "refundAmount must not be null");
            Objects.requireNonNull(penaltyAmount, "penaltyAmount must not be null");
            Objects.requireNonNull(reason, "reason must not be null");
            Objects.requireNonNull(evaluatedAt, "evaluatedAt must not be null");
        }
    }

    record Denied(
            String reason,
            Instant evaluatedAt
    ) implements CancellationDecision {
        public Denied {
            Objects.requireNonNull(reason, "reason must not be null");
            Objects.requireNonNull(evaluatedAt, "evaluatedAt must not be null");
        }
    }
}
