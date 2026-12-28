package com.tabitravel.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.web.CorrelationIdFilter;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class OutboxWriter {

    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final String bookingTopic;

    public OutboxWriter(
            OutboxEventRepository outboxEventRepository,
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${tabitravel.kafka.booking-topic:travel.booking.events.v1}") String bookingTopic
    ) {
        this.outboxEventRepository = outboxEventRepository;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.bookingTopic = bookingTopic;
    }

    public record BookingEventData(
            String bookingId,
            String bookingReference,
            String hotelName,
            String roomTypeName,
            String guestName,
            String guestEmail,
            String checkIn,
            String checkOut,
            String totalAmount,
            String currency,
            String refundAmount
    ) {
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public OutboxEventEntity writeBookingEvent(String eventType, BookingEventData data, String correlationId) {
        Instant now = clock.instant();
        String eventId = UUID.randomUUID().toString();
        String effectiveCorrelationId = resolveCorrelationId(correlationId);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bookingReference", data.bookingReference());
        payload.put("hotelName", data.hotelName());
        payload.put("roomTypeName", data.roomTypeName());
        payload.put("guestName", data.guestName());
        payload.put("guestEmail", data.guestEmail());
        payload.put("checkIn", data.checkIn());
        payload.put("checkOut", data.checkOut());
        payload.put("totalAmount", data.totalAmount());
        payload.put("currency", data.currency());
        if (data.refundAmount() != null) {
            payload.put("refundAmount", data.refundAmount());
        }

        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("eventId", eventId);
        envelope.put("eventType", eventType);
        envelope.put("schemaVersion", 1);
        envelope.put("occurredAt", now.toString());
        envelope.put("bookingId", data.bookingId());
        envelope.put("correlationId", effectiveCorrelationId);
        envelope.put("payload", payload);

        String json;
        try {
            json = objectMapper.writeValueAsString(envelope);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize outbox event envelope", e);
        }

        OutboxEventEntity entity = new OutboxEventEntity(
                eventId,
                "BOOKING",
                data.bookingId(),
                eventType,
                bookingTopic,
                data.bookingId(),
                json,
                OutboxStatus.PENDING,
                now,
                now
        );
        return outboxEventRepository.save(entity);
    }

    private String resolveCorrelationId(String correlationId) {
        if (correlationId != null && !correlationId.isBlank()) {
            return correlationId;
        }
        String mdc = MDC.get(CorrelationIdFilter.MDC_KEY);
        return (mdc != null && !mdc.isBlank()) ? mdc : "corr-" + UUID.randomUUID();
    }
}
