package com.tabitravel.booking.domain;

import com.tabitravel.common.money.Money;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

public final class FreeUntilCutoffPolicy implements CancellationPolicy {

    @Override
    public CancellationDecision evaluate(Money paidAmount, CancellationTerms terms, Clock clock) {
        Objects.requireNonNull(paidAmount, "paidAmount must not be null");
        Objects.requireNonNull(terms, "terms must not be null");
        Objects.requireNonNull(clock, "clock must not be null");

        Instant now = Instant.now(clock);
        int scale = Math.max(0, paidAmount.currency().getDefaultFractionDigits());
        Money normalizedPaid = paidAmount.scaled(scale);

        if (terms.freeCancellationCutoffUtc() != null && now.isBefore(terms.freeCancellationCutoffUtc())) {
            Money zeroPenalty = Money.of(BigDecimal.ZERO, paidAmount.currency()).scaled(scale);
            return new CancellationDecision.Refund(
                    normalizedPaid,
                    zeroPenalty,
                    "Cancelled before free cancellation cutoff",
                    now
            );
        }
        return new CancellationDecision.Denied("Free cancellation cutoff has passed", now);
    }
}
