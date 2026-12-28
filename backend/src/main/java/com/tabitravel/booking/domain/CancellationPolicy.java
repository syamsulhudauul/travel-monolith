package com.tabitravel.booking.domain;

import com.tabitravel.common.money.Money;

import java.time.Clock;

public interface CancellationPolicy {

    CancellationDecision evaluate(Money paidAmount, CancellationTerms terms, Clock clock);
}
