package com.tabitravel.booking.domain;

import com.tabitravel.common.money.Money;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

public final class PartialRefundPolicy implements CancellationPolicy {

    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);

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

        if (terms.partialRefundPercent() <= 0) {
            return new CancellationDecision.Denied("No partial refund available after cutoff", now);
        }

        BigDecimal factor = BigDecimal.valueOf(terms.partialRefundPercent())
                .divide(ONE_HUNDRED, 6, RoundingMode.HALF_UP);
        Money refund = normalizedPaid.multiply(factor, scale);
        if (refund.compareTo(normalizedPaid) > 0) {
            refund = normalizedPaid;
        }
        Money penalty = normalizedPaid.subtract(refund).scaled(scale);
        return new CancellationDecision.Refund(
                refund,
                penalty,
                "Partial refund (" + terms.partialRefundPercent() + "%) applied after cutoff",
                now
        );
    }
}
