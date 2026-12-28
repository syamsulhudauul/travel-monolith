package com.tabitravel.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.booking.BookingDto;
import com.tabitravel.booking.BookingService;
import com.tabitravel.booking.CreateHoldRequest;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.outbox.OutboxEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PaymentWebhookSignatureTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private WebhookSignatureVerifier signatureVerifier;

    @Autowired
    private WebhookEventRepository webhookEventRepository;

    @Autowired
    private BookingService bookingService;

    @Autowired
    private PaymentConfirmationCoordinator paymentCoordinator;

    @Autowired
    private PaymentAttemptRepository paymentAttemptRepository;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private Clock clock;

    @Test
    void rejectsUnsignedWrongSignatureAndStaleTimestampAndDeduplicatesValidWebhook() throws Exception {
        LocalDate stayDate = LocalDate.of(2027, 9, 1);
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
                        "Kenji Sato",
                        "kenji.sato@example.com",
                        LockStrategy.CONDITIONAL
                ),
                "webhook-test-user",
                "wh-hold-" + UUID.randomUUID()
        ).value();

        BookingDto pending = paymentCoordinator.confirmBooking(
                hold.bookingId(),
                "webhook-test-user",
                "wh-confirm-" + UUID.randomUUID(),
                new ConfirmBookingRequest(hold.version(), "tok_timeout", SimulatePaymentOutcome.TIMEOUT),
                "corr-wh"
        ).value();

        PaymentAttemptEntity attempt = paymentAttemptRepository.findById(pending.paymentAttemptId()).orElseThrow();
        String providerEventId = "evt-" + UUID.randomUUID();
        String rawBody = objectMapper.writeValueAsString(new PaymentWebhookRequest(
                attempt.getProviderAttemptId(),
                providerEventId,
                PaymentWebhookRequest.WebhookStatus.CAPTURED
        ));

        long nowSec = clock.instant().getEpochSecond();

        // Unsigned -> 401
        mockMvc.perform(post("/api/v1/payments/webhooks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rawBody))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        // Wrong signature -> 401
        mockMvc.perform(post("/api/v1/payments/webhooks")
                        .header("X-Webhook-Timestamp", String.valueOf(nowSec))
                        .header("X-Webhook-Signature", "v1=0000000000000000000000000000000000000000000000000000000000000000")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rawBody))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        // Stale (>300s) timestamp -> 401
        long staleSec = nowSec - 301;
        mockMvc.perform(post("/api/v1/payments/webhooks")
                        .header("X-Webhook-Timestamp", String.valueOf(staleSec))
                        .header("X-Webhook-Signature", signatureVerifier.sign(staleSec, rawBody))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rawBody))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        // Valid signature -> 200 OK & confirms booking
        String validSig = signatureVerifier.sign(nowSec, rawBody);
        mockMvc.perform(post("/api/v1/payments/webhooks")
                        .header("X-Webhook-Timestamp", String.valueOf(nowSec))
                        .header("X-Webhook-Signature", validSig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rawBody))
                .andExpect(status().isOk());

        assertThat(bookingService.getBooking(hold.bookingId(), "webhook-test-user").status()).isEqualTo("CONFIRMED");
        assertThat(webhookEventRepository.existsById(providerEventId)).isTrue();
        assertThat(outboxEventRepository.findByAggregateIdOrderByCreatedAtAsc(hold.bookingId())).hasSize(1);

        // Duplicate providerEventId -> 200 OK idempotently without re-running reconciliation
        mockMvc.perform(post("/api/v1/payments/webhooks")
                        .header("X-Webhook-Timestamp", String.valueOf(nowSec))
                        .header("X-Webhook-Signature", validSig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rawBody))
                .andExpect(status().isOk());

        assertThat(outboxEventRepository.findByAggregateIdOrderByCreatedAtAsc(hold.bookingId())).hasSize(1);
    }
}
