package com.tabitravel.payment;

import com.tabitravel.booking.BookingDto;
import com.tabitravel.booking.BookingService;
import com.tabitravel.booking.CreateHoldRequest;
import com.tabitravel.booking.HoldExpirySweeper;
import com.tabitravel.common.money.Money;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.outbox.OutboxEventEntity;
import com.tabitravel.outbox.OutboxEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LateCaptureRefundFailureRetryTest {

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

    static class FlakyRefundPaymentGateway implements PaymentGateway {
        private final SimulatedPaymentGateway delegate;
        private final AtomicBoolean failNextRefund = new AtomicBoolean(false);
        private final AtomicInteger successfulRefundCalls = new AtomicInteger(0);

        FlakyRefundPaymentGateway(SimulatedPaymentGateway delegate) {
            this.delegate = delegate;
        }

        void setFailNextRefund(boolean fail) {
            failNextRefund.set(fail);
        }

        int getSuccessfulRefundCalls() {
            return successfulRefundCalls.get();
        }

        @Override
        public PaymentChargeResult charge(
                String providerAttemptId,
                Money amount,
                String paymentMethodToken,
                SimulatePaymentOutcome simulateOutcome
        ) {
            return delegate.charge(providerAttemptId, amount, paymentMethodToken, simulateOutcome);
        }

        @Override
        public void voidOrRefund(String providerAttemptId, BigDecimal amount, String currency) {
            if (failNextRefund.get()) {
                throw new IllegalStateException("Simulated downstream refund timeout");
            }
            delegate.voidOrRefund(providerAttemptId, amount, currency);
            successfulRefundCalls.incrementAndGet();
        }
    }

    @TestConfiguration
    static class TestBeansConfig {
        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }

        @Bean
        @Primary
        FlakyRefundPaymentGateway flakyRefundPaymentGateway(SimulatedPaymentGateway delegate) {
            return new FlakyRefundPaymentGateway(delegate);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MutableClock clock;

    @Autowired
    private FlakyRefundPaymentGateway flakyGateway;

    @Autowired
    private BookingService bookingService;

    @Autowired
    private PaymentConfirmationCoordinator paymentCoordinator;

    @Autowired
    private HoldExpirySweeper holdExpirySweeper;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private PaymentAttemptRepository paymentAttemptRepository;

    @Autowired
    private WebhookEventRepository webhookEventRepository;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private WebhookSignatureVerifier signatureVerifier;

    @Test
    void failedRefundLeavesRefundPendingAndRetriesIdempotentlyToRefunded() throws Exception {
        LocalDate stayDate = LocalDate.of(2027, 9, 5);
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
                        "Yuki Watanabe",
                        "yuki@example.com",
                        LockStrategy.CONDITIONAL
                ),
                "late-refund-owner",
                "hold-" + UUID.randomUUID()
        ).value();

        BookingDto pending = paymentCoordinator.confirmBooking(
                hold.bookingId(),
                "late-refund-owner",
                "confirm-" + UUID.randomUUID(),
                new ConfirmBookingRequest(hold.version(), "tok_timeout", SimulatePaymentOutcome.TIMEOUT),
                "corr-late-refund"
        ).value();

        PaymentAttemptEntity attempt = paymentAttemptRepository.findById(pending.paymentAttemptId()).orElseThrow();
        clock.advance(Duration.ofMinutes(16));
        assertThat(holdExpirySweeper.sweepExpiredHolds()).isGreaterThanOrEqualTo(1);

        String eventId = "evt-late-refund-" + UUID.randomUUID();
        String payload = """
                {"providerAttemptId":"%s","providerEventId":"%s","status":"CAPTURED"}
                """.formatted(attempt.getProviderAttemptId(), eventId).trim();

        // 1st attempt: gateway throws -> 503 + REFUND_PENDING state persisted
        flakyGateway.setFailNextRefund(true);
        postSignedWebhook(payload)
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.errorCode").value("SERVICE_UNAVAILABLE"));

        WebhookEventEntity pendingEvent = webhookEventRepository.findById(eventId).orElseThrow();
        assertThat(pendingEvent.getProcessingStatus()).isEqualTo(WebhookProcessingStatus.REFUND_PENDING);
        assertThat(pendingEvent.getRetryCount()).isEqualTo(1);
        assertThat(pendingEvent.getLastError()).contains("Simulated downstream refund timeout");
        assertThat(paymentAttemptRepository.findById(attempt.getId()).orElseThrow().getStatus())
                .isEqualTo(PaymentStatus.REFUND_PENDING);

        // 2nd attempt with SAME providerEventId: gateway succeeds -> REFUNDED + COMPLETED + outbox event
        flakyGateway.setFailNextRefund(false);
        postSignedWebhook(payload)
                .andExpect(status().isOk());

        assertThat(flakyGateway.getSuccessfulRefundCalls()).isEqualTo(1);
        assertThat(paymentAttemptRepository.findById(attempt.getId()).orElseThrow().getStatus())
                .isEqualTo(PaymentStatus.REFUNDED);
        assertThat(webhookEventRepository.findById(eventId).orElseThrow().getProcessingStatus())
                .isEqualTo(WebhookProcessingStatus.COMPLETED);

        List<OutboxEventEntity> events = outboxEventRepository.findByAggregateIdOrderByCreatedAtAsc(hold.bookingId());
        assertThat(events).extracting(OutboxEventEntity::getEventType)
                .contains("PAYMENT_RECONCILIATION_REFUNDED");

        // 3rd attempt with SAME providerEventId: idempotent 200 OK no-op
        postSignedWebhook(payload)
                .andExpect(status().isOk());
        assertThat(flakyGateway.getSuccessfulRefundCalls()).isEqualTo(1);
    }

    private org.springframework.test.web.servlet.ResultActions postSignedWebhook(String body) throws Exception {
        long ts = clock.instant().getEpochSecond();
        String sig = signatureVerifier.sign(ts, body);
        return mockMvc.perform(post("/api/v1/payments/webhooks")
                .header("X-Webhook-Timestamp", String.valueOf(ts))
                .header("X-Webhook-Signature", sig)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
