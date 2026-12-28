package com.tabitravel.booking.domain;

import com.tabitravel.common.money.Money;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

public final class NonRefundablePolicy implements CancellationPolicy {

    @Override
    public CancellationDecision evaluate(Money paidAmount, CancellationTerms terms, Clock clock) {
        Objects.requireNonNull(paidAmount, "paidAmount must not be null");
        Objects.requireNonNull(terms, "terms must not be null");
        Objects.requireNonNull(clock, "clock must not be null");

        return new CancellationDecision.Denied("Rate plan is non-refundable", Instant.now(clock));
    }
}
