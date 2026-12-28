package com.tabitravel.outbox;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.port.EventPublisherPort;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class TransactionalOutboxRollbackTest {

    record PublishedMessage(String topic, String partitionKey, String payload) {
    }

    @TestConfiguration
    static class CapturingPublisherConfig {
        private final List<PublishedMessage> messages = new CopyOnWriteArrayList<>();

        @Bean
        @Primary
        EventPublisherPort capturingEventPublisher() {
            return (topic, partitionKey, payload) -> messages.add(new PublishedMessage(topic, partitionKey, payload));
        }

        @Bean
        List<PublishedMessage> capturedMessages() {
            return messages;
        }
    }

    @Autowired
    private OutboxWriter outboxWriter;

    @Autowired
    private OutboxRelay outboxRelay;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private List<PublishedMessage> capturedMessages;

    @Test
    void rolledBackTransactionLeavesZeroOutboxRowsWhileCommittedProducesCanonicalEnvelope() throws Exception {
        capturedMessages.clear();
        String rolledBackBookingId = "bkg-rollback-" + UUID.randomUUID();

        assertThatThrownBy(() -> transactionTemplate.executeWithoutResult(status -> {
            outboxWriter.writeBookingEvent(
                    "BOOKING_CONFIRMED",
                    new OutboxWriter.BookingEventData(
                            rolledBackBookingId,
                            "TABI-ROLLBACK-1",
                            "Shinjuku Grand Horizon Hotel",
                            "Deluxe King",
                            "Haruki Sato",
                            "haruki@example.com",
                            "2027-01-15",
                            "2027-01-17",
                            "49000.00",
                            "JPY",
                            null
                    ),
                    "corr-rollback"
            );
            throw new IllegalStateException("Simulated failure after outbox insert");
        })).isInstanceOf(IllegalStateException.class);

        assertThat(outboxEventRepository.findByAggregateIdOrderByCreatedAtAsc(rolledBackBookingId)).isEmpty();

        String committedBookingId = "bkg-commit-" + UUID.randomUUID();
        transactionTemplate.executeWithoutResult(status -> outboxWriter.writeBookingEvent(
                "BOOKING_CONFIRMED",
                new OutboxWriter.BookingEventData(
                        committedBookingId,
                        "TABI-2026-88412",
                        "Shinjuku Grand Horizon Hotel",
                        "Deluxe King City View",
                        "Haruki Sato",
                        "haruki.sato@example.com",
                        "2027-01-15",
                        "2027-01-17",
                        "49000.00",
                        "JPY",
                        null
                ),
                "corr-9a8b7c6d"
        ));

        List<OutboxEventEntity> rows = outboxEventRepository.findByAggregateIdOrderByCreatedAtAsc(committedBookingId);
        assertThat(rows).hasSize(1);
        assertThat(rows.get(0).getStatus()).isEqualTo(OutboxStatus.PENDING);

        int published = outboxRelay.relayPendingEvents();
        assertThat(published).isGreaterThanOrEqualTo(1);

        PublishedMessage msg = capturedMessages.stream()
                .filter(m -> committedBookingId.equals(m.partitionKey()))
                .findFirst()
                .orElseThrow();

        assertThat(msg.topic()).isEqualTo("travel.booking.events.v1");
        assertThat(msg.partitionKey()).isEqualTo(committedBookingId);

        JsonNode envelope = objectMapper.readTree(msg.payload());
        assertThat(envelope.get("eventId").asText()).isNotBlank();
        assertThat(envelope.get("eventType").asText()).isEqualTo("BOOKING_CONFIRMED");
        assertThat(envelope.get("schemaVersion").asInt()).isEqualTo(1);
        assertThat(envelope.get("occurredAt").asText()).isNotBlank();
        assertThat(envelope.get("bookingId").asText()).isEqualTo(committedBookingId);
        assertThat(envelope.get("correlationId").asText()).isEqualTo("corr-9a8b7c6d");

        JsonNode payload = envelope.get("payload");
        assertThat(payload.get("bookingReference").asText()).isEqualTo("TABI-2026-88412");
        assertThat(payload.get("hotelName").asText()).isEqualTo("Shinjuku Grand Horizon Hotel");
        assertThat(payload.get("roomTypeName").asText()).isEqualTo("Deluxe King City View");
        assertThat(payload.get("guestName").asText()).isEqualTo("Haruki Sato");
        assertThat(payload.get("guestEmail").asText()).isEqualTo("haruki.sato@example.com");
        assertThat(payload.get("checkIn").asText()).isEqualTo("2027-01-15");
        assertThat(payload.get("checkOut").asText()).isEqualTo("2027-01-17");
        assertThat(payload.get("totalAmount").asText()).isEqualTo("49000.00");
        assertThat(payload.get("currency").asText()).isEqualTo("JPY");

        OutboxEventEntity updated = outboxEventRepository.findById(rows.get(0).getId()).orElseThrow();
        assertThat(updated.getStatus()).isEqualTo(OutboxStatus.PUBLISHED);
    }
}
