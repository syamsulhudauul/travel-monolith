package com.tabitravel.outbox;

import com.tabitravel.common.port.EventPublisherPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);
    private static final int MAX_RETRIES = 5;

    private final OutboxEventRepository outboxEventRepository;
    private final EventPublisherPort eventPublisherPort;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public OutboxRelay(
            OutboxEventRepository outboxEventRepository,
            EventPublisherPort eventPublisherPort,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.outboxEventRepository = outboxEventRepository;
        this.eventPublisherPort = eventPublisherPort;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${tabitravel.outbox.relay-delay-ms:5000}")
    public int relayPendingEvents() {
        Instant now = clock.instant();
        List<OutboxEventEntity> due = outboxEventRepository.findDueEvents(OutboxStatus.PENDING, now);
        int publishedCount = 0;

        for (OutboxEventEntity event : due) {
            boolean published = relaySingle(event.getId());
            if (published) {
                publishedCount++;
            }
        }
        return publishedCount;
    }

    private boolean relaySingle(String eventId) {
        return Boolean.TRUE.equals(transactionTemplate.execute(status -> {
            OutboxEventEntity event = outboxEventRepository.findById(eventId).orElse(null);
            if (event == null || event.getStatus() != OutboxStatus.PENDING) {
                return false;
            }
            Instant now = clock.instant();
            try {
                eventPublisherPort.publish(event.getTopic(), event.getPartitionKey(), event.getPayload());
                event.markPublished(now);
                outboxEventRepository.save(event);
                return true;
            } catch (Exception ex) {
                log.warn("Outbox publish failed for eventId={} attempt={}: {}",
                        eventId, event.getRetryCount() + 1, ex.getMessage());
                event.recordFailure(ex.getMessage(), MAX_RETRIES, now);
                outboxEventRepository.save(event);
                return false;
            }
        }));
    }

    public long countPending() {
        return outboxEventRepository.countByStatus(OutboxStatus.PENDING);
    }

    public double oldestPendingAgeSeconds() {
        return outboxEventRepository.findFirstByStatusOrderByCreatedAtAsc(OutboxStatus.PENDING)
                .map(oldest -> Math.max(0.0, Duration.between(oldest.getCreatedAt(), clock.instant()).toMillis() / 1000.0))
                .orElse(0.0);
    }
}
