package com.tabitravel.outbox;

import com.tabitravel.common.port.EventPublisherPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);
    private static final int MAX_RETRIES = 5;
    private static final Duration LEASE_DURATION = Duration.ofSeconds(30);

    private final OutboxEventRepository outboxEventRepository;
    private final EventPublisherPort eventPublisherPort;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;
    private final String instanceId;

    @Autowired
    public OutboxRelay(
            OutboxEventRepository outboxEventRepository,
            EventPublisherPort eventPublisherPort,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this(outboxEventRepository, eventPublisherPort, transactionTemplate, clock,
                "relay-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
    }

    public OutboxRelay(
            OutboxEventRepository outboxEventRepository,
            EventPublisherPort eventPublisherPort,
            TransactionTemplate transactionTemplate,
            Clock clock,
            String instanceId
    ) {
        this.outboxEventRepository = outboxEventRepository;
        this.eventPublisherPort = eventPublisherPort;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
        this.instanceId = instanceId;
    }

    private record ClaimedEvent(String id, String topic, String partitionKey, String payload) {
    }

    @Scheduled(fixedDelayString = "${tabitravel.outbox.relay-delay-ms:5000}")
    public int relayPendingEvents() {
        // TX 1: Claim due events with atomic conditional lease update
        List<ClaimedEvent> claimed = transactionTemplate.execute(status -> {
            Instant now = clock.instant();
            Instant leaseUntil = now.plus(LEASE_DURATION);
            List<String> candidateIds = outboxEventRepository.findClaimableEventIds(now);
            List<ClaimedEvent> batch = new ArrayList<>();
            for (String id : candidateIds) {
                if (outboxEventRepository.claimEvent(id, instanceId, leaseUntil, now) == 1) {
                    outboxEventRepository.findById(id).ifPresent(event -> batch.add(
                            new ClaimedEvent(
                                    event.getId(),
                                    event.getTopic(),
                                    event.getPartitionKey(),
                                    event.getPayload()
                            )
                    ));
                }
            }
            return batch;
        });

        if (claimed == null || claimed.isEmpty()) {
            return 0;
        }

        int publishedCount = 0;
        for (ClaimedEvent event : claimed) {
            try {
                // Phase 2: Publish strictly OUTSIDE any DB transaction
                eventPublisherPort.publish(event.topic(), event.partitionKey(), event.payload());

                // TX 2 (success): Finalize to PUBLISHED only if still owned by this claimant
                Integer updated = transactionTemplate.execute(status ->
                        outboxEventRepository.markPublishedByClaimant(event.id(), instanceId, clock.instant())
                );
                if (updated != null && updated == 1) {
                    publishedCount++;
                }
            } catch (Exception ex) {
                log.warn("Outbox publish failed for eventId={} instanceId={}: {}",
                        event.id(), instanceId, ex.getMessage());

                // TX 2 (failure): Record retry/backoff and release lease
                transactionTemplate.executeWithoutResult(status ->
                        outboxEventRepository.findById(event.id()).ifPresent(entity -> {
                            if (instanceId.equals(entity.getClaimedBy())) {
                                entity.recordFailure(ex.getMessage(), MAX_RETRIES, clock.instant());
                                outboxEventRepository.save(entity);
                            }
                        })
                );
            }
        }
        return publishedCount;
    }

    public long countPending() {
        return outboxEventRepository.countByStatus(OutboxStatus.PENDING);
    }

    public long countFailed() {
        return outboxEventRepository.countByStatus(OutboxStatus.FAILED);
    }

    public int replayFailedEvents() {
        Integer count = transactionTemplate.execute(status ->
                outboxEventRepository.replayFailedEvents(clock.instant()));
        return count != null ? count : 0;
    }

    public double oldestPendingAgeSeconds() {
        return outboxEventRepository.findFirstByStatusOrderByCreatedAtAsc(OutboxStatus.PENDING)
                .map(oldest -> Math.max(0.0, Duration.between(oldest.getCreatedAt(), clock.instant()).toMillis() / 1000.0))
                .orElse(0.0);
    }
}
