package com.tabitravel.outbox;

import io.micrometer.core.instrument.MeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OutboxFailedMetricsAndReplayTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private OutboxRelay outboxRelay;

    @Autowired
    private MeterRegistry meterRegistry;

    @Autowired
    private Clock clock;

    @Test
    void failedOutboxEventIsExposedInMetricsAndReplayedToPublished() throws Exception {
        Instant now = clock.instant();
        String eventId = "evt-failed-" + UUID.randomUUID();
        OutboxEventEntity failed = new OutboxEventEntity(
                eventId,
                "BOOKING",
                "bkg-failed-1",
                "BOOKING_CONFIRMED",
                "travel.booking.events.v1",
                "bkg-failed-1",
                "{\"eventId\":\"" + eventId + "\"}",
                OutboxStatus.PENDING,
                now.minusSeconds(10),
                now.minusSeconds(10)
        );
        for (int i = 0; i < 5; i++) {
            failed.recordFailure("Simulated broker failure " + i, 5, now);
        }
        assertThat(failed.getStatus()).isEqualTo(OutboxStatus.FAILED);
        outboxEventRepository.saveAndFlush(failed);

        mockMvc.perform(get("/api/v1/ops/metrics-summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outboxFailedCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        Double gaugeVal = meterRegistry.get("tabitravel_outbox_failed_count").gauge().value();
        assertThat(gaugeVal).isGreaterThanOrEqualTo(1.0);

        mockMvc.perform(post("/api/v1/ops/outbox/replay-failed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.replayedCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        OutboxEventEntity reset = outboxEventRepository.findById(eventId).orElseThrow();
        assertThat(reset.getStatus()).isEqualTo(OutboxStatus.PENDING);
        assertThat(reset.getRetryCount()).isZero();
        assertThat(reset.getClaimedBy()).isNull();
        assertThat(reset.getClaimedUntil()).isNull();

        int published = outboxRelay.relayPendingEvents();
        assertThat(published).isGreaterThanOrEqualTo(1);

        OutboxEventEntity afterRelay = outboxEventRepository.findById(eventId).orElseThrow();
        assertThat(afterRelay.getStatus()).isEqualTo(OutboxStatus.PUBLISHED);
        assertThat(outboxRelay.countFailed()).isZero();
    }
}
