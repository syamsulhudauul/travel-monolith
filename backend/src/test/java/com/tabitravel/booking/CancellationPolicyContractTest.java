package com.tabitravel.booking;

import com.tabitravel.booking.domain.CancellationDecision;
import com.tabitravel.booking.domain.CancellationPolicy;
import com.tabitravel.booking.domain.CancellationTerms;
import com.tabitravel.booking.domain.FreeUntilCutoffPolicy;
import com.tabitravel.booking.domain.NonRefundablePolicy;
import com.tabitravel.booking.domain.PartialRefundPolicy;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.time.CancellationCutoffResolver;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

class CancellationPolicyContractTest {

    static Stream<CancellationPolicy> allPolicies() {
        return Stream.of(
                new FreeUntilCutoffPolicy(),
                new PartialRefundPolicy(),
                new NonRefundablePolicy()
        );
    }

    @ParameterizedTest
    @MethodSource("allPolicies")
    void refundNeverExceedsPaidAmountAndPreservesCurrency(CancellationPolicy policy) {
        Money paid = Money.of("24500.00", "USD");
        Instant cutoff = Instant.parse("2027-03-01T09:00:00Z");
        CancellationTerms terms = new CancellationTerms("TEST", cutoff, 50);

        for (Instant now : new Instant[]{
                cutoff.minusSeconds(3600),
                cutoff,
                cutoff.plusSeconds(3600)
        }) {
            CancellationDecision decision = policy.evaluate(paid, terms, Clock.fixed(now, ZoneOffset.UTC));
            if (decision instanceof CancellationDecision.Refund refund) {
                assertThat(refund.refundAmount().currency()).isEqualTo(paid.currency());
                assertThat(refund.penaltyAmount().currency()).isEqualTo(paid.currency());
                assertThat(refund.refundAmount().compareTo(paid)).isLessThanOrEqualTo(0);
                assertThat(refund.refundAmount().add(refund.penaltyAmount())).isEqualTo(paid);
            }
        }
    }

    @Test
    void exactCutoffBoundaryIsExclusiveForFreeCancellation() {
        FreeUntilCutoffPolicy policy = new FreeUntilCutoffPolicy();
        Money paid = Money.of("32000", "JPY");
        Instant cutoff = Instant.parse("2027-05-10T09:00:00Z");
        CancellationTerms terms = new CancellationTerms("FREE_UNTIL_CUTOFF", cutoff, 0);

        CancellationDecision oneNanoBefore = policy.evaluate(
                paid, terms, Clock.fixed(cutoff.minusNanos(1), ZoneOffset.UTC));
        assertThat(oneNanoBefore).isInstanceOf(CancellationDecision.Refund.class);
        assertThat(((CancellationDecision.Refund) oneNanoBefore).refundAmount()).isEqualTo(paid);

        CancellationDecision atExactCutoff = policy.evaluate(
                paid, terms, Clock.fixed(cutoff, ZoneOffset.UTC));
        assertThat(atExactCutoff).isInstanceOf(CancellationDecision.Denied.class);
    }

    @Test
    void partialRefundAppliesConfiguredPercentageAfterCutoff() {
        PartialRefundPolicy policy = new PartialRefundPolicy();
        Money paid = Money.of("50000", "JPY");
        Instant cutoff = Instant.parse("2027-05-10T09:00:00Z");
        CancellationTerms terms = new CancellationTerms("PARTIAL_REFUND", cutoff, 50);

        CancellationDecision afterCutoff = policy.evaluate(
                paid, terms, Clock.fixed(cutoff.plusSeconds(1), ZoneOffset.UTC));
        assertThat(afterCutoff).isInstanceOf(CancellationDecision.Refund.class);
        CancellationDecision.Refund refund = (CancellationDecision.Refund) afterCutoff;
        assertThat(refund.refundAmount()).isEqualTo(Money.of("25000", "JPY"));
        assertThat(refund.penaltyAmount()).isEqualTo(Money.of("25000", "JPY"));
    }

    @Test
    void nonRefundableAlwaysDeniesEvenBeforeCutoff() {
        NonRefundablePolicy policy = new NonRefundablePolicy();
        Money paid = Money.of("40000", "JPY");
        Instant cutoff = Instant.parse("2027-05-10T09:00:00Z");
        CancellationTerms terms = new CancellationTerms("NON_REFUNDABLE", cutoff, 0);

        CancellationDecision decision = policy.evaluate(
                paid, terms, Clock.fixed(cutoff.minusSeconds(86400), ZoneOffset.UTC));
        assertThat(decision).isInstanceOf(CancellationDecision.Denied.class);
    }

    @Test
    void dstSpringForwardAndFallBackCutoffsWorkDeterministicallyWithFixedClock() {
        FreeUntilCutoffPolicy policy = new FreeUntilCutoffPolicy();
        Money paid = Money.of("200.00", "USD");
        ZoneId newYork = ZoneId.of("America/New_York");

        // Spring forward in NY: 2027-03-14 02:00 does not exist -> shifts to 03:00 EDT (07:00 UTC)
        Instant springCutoff = CancellationCutoffResolver.resolveCutoffUtc(
                LocalDate.of(2027, 3, 15), 1, 2, newYork);
        CancellationTerms springTerms = new CancellationTerms("FREE_UNTIL_CUTOFF", springCutoff, 0);

        assertThat(policy.evaluate(paid, springTerms, Clock.fixed(springCutoff.minusSeconds(1), ZoneOffset.UTC)))
                .isInstanceOf(CancellationDecision.Refund.class);
        assertThat(policy.evaluate(paid, springTerms, Clock.fixed(springCutoff, ZoneOffset.UTC)))
                .isInstanceOf(CancellationDecision.Denied.class);

        // Fall back in NY: 2027-11-07 01:30/01:00 overlaps -> earlier offset (-04:00 -> 05:00 UTC)
        Instant fallCutoff = CancellationCutoffResolver.resolveCutoffUtc(
                LocalDate.of(2027, 11, 8), 1, 1, newYork);
        CancellationTerms fallTerms = new CancellationTerms("FREE_UNTIL_CUTOFF", fallCutoff, 0);

        assertThat(policy.evaluate(paid, fallTerms, Clock.fixed(fallCutoff.minusSeconds(1), ZoneOffset.UTC)))
                .isInstanceOf(CancellationDecision.Refund.class);
        assertThat(policy.evaluate(paid, fallTerms, Clock.fixed(fallCutoff, ZoneOffset.UTC)))
                .isInstanceOf(CancellationDecision.Denied.class);
    }
}
