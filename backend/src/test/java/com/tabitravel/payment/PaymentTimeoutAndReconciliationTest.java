package com.tabitravel.payment;

import com.tabitravel.booking.BookingDto;
import com.tabitravel.booking.BookingService;
import com.tabitravel.booking.CreateHoldRequest;
import com.tabitravel.booking.HoldExpirySweeper;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.outbox.OutboxEventEntity;
import com.tabitravel.outbox.OutboxEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class PaymentTimeoutAndReconciliationTest {

    static class MutableClock extends Clock {
        private final AtomicReference<Instant> current = new AtomicReference<>(Instant.parse("2026-12-28T10:00:00Z"));

        void advance(Duration duration) {
            current.updateAndGet(t -> t.plus(duration));
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return current.get();
        }
    }

    @TestConfiguration
    static class TestBeansConfig {
        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }
    }

    @Autowired
    private MutableClock clock;

    @Autowired
    private BookingService bookingService;

    @Autowired
    private PaymentConfirmationCoordinator paymentCoordinator;

    @Autowired
    private PaymentWebhookService webhookService;

    @Autowired
    private HoldExpirySweeper holdExpirySweeper;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private PaymentAttemptRepository paymentAttemptRepository;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private SimulatedPaymentGateway simulatedPaymentGateway;

    @Test
    void timeoutFollowedByHoldExpiryAndLateCapturedWebhookTriggersAutoRefundAndOutboxEvent() {
        simulatedPaymentGateway.clearHistory();
        LocalDate stayDate = LocalDate.of(2027, 7, 1);
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", "rt-lab-last-room", stayDate, 1);

        BookingDto hold = bookingService.createHold(
                new CreateHoldRequest(
                        "htl-tokyo-shinjuku",
                        "rt-lab-last-room",
                        "rp-lab-last-room-flex",
                        stayDate,
                        stayDate.plusDays(1),
                        1,
                        1,
                        "JPY",
                        null,
                        "35200.00",
                        "Kenji Tanaka",
                        "kenji@example.com",
                        LockStrategy.CONDITIONAL
                ),
                "reconcile-test",
                "hold-" + UUID.randomUUID()
        ).value();

        // Confirm with TIMEOUT -> PAYMENT_PENDING
        BookingDto pending = paymentCoordinator.confirmBooking(
                hold.bookingId(),
                "reconcile-test",
                "confirm-" + UUID.randomUUID(),
                new ConfirmBookingRequest(hold.version(), "tok_timeout", SimulatePaymentOutcome.TIMEOUT),
                "corr-timeout"
        ).value();
        assertThat(pending.status()).isEqualTo("PAYMENT_PENDING");
        assertThat(inventoryService.getAvailableRooms("rt-lab-last-room", stayDate)).isZero();

        PaymentAttemptEntity attempt = paymentAttemptRepository.findById(pending.paymentAttemptId()).orElseThrow();
        assertThat(attempt.getStatus()).isEqualTo(PaymentStatus.TIMEOUT);

        // Advance clock past 15-minute hold TTL and run sweeper
        clock.advance(Duration.ofMinutes(16));
        int expiredCount = holdExpirySweeper.sweepExpiredHolds();
        assertThat(expiredCount).isGreaterThanOrEqualTo(1);
        assertThat(bookingService.getBooking(hold.bookingId(), "reconcile-test").status()).isEqualTo("EXPIRED");
        assertThat(inventoryService.getAvailableRooms("rt-lab-last-room", stayDate)).isEqualTo(1);

        // Late CAPTURED webhook arrives -> triggers voidOrRefund + PAYMENT_RECONCILIATION_REFUNDED outbox event
        webhookService.handleWebhook(
                new PaymentWebhookRequest(
                        attempt.getProviderAttemptId(),
                        "evt-" + UUID.randomUUID(),
                        PaymentWebhookRequest.WebhookStatus.CAPTURED
                ),
                "corr-webhook-reconcile"
        );

        PaymentAttemptEntity updatedAttempt = paymentAttemptRepository.findById(attempt.getId()).orElseThrow();
        assertThat(updatedAttempt.getStatus()).isEqualTo(PaymentStatus.REFUNDED);
        assertThat(simulatedPaymentGateway.getVoidOrRefundHistory())
                .anyMatch(r -> r.providerAttemptId().equals(attempt.getProviderAttemptId()));

        List<OutboxEventEntity> events = outboxEventRepository.findByAggregateIdOrderByCreatedAtAsc(hold.bookingId());
        assertThat(events).extracting(OutboxEventEntity::getEventType)
                .contains("BOOKING_HOLD_EXPIRED", "PAYMENT_RECONCILIATION_REFUNDED");
    }
}
