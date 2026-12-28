package com.tabitravel.outbox;

import com.tabitravel.common.port.EventPublisherPort;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = "spring.datasource.hikari.maximum-pool-size=10")
@ActiveProfiles("test")
class OutboxMultiReplicaAndNonTxPublishTest {

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private Clock clock;

    @Test
    void twoConcurrentRelayInstancesPublishEachEventExactlyOnceOutsideDbTransaction() throws InterruptedException {
        Instant now = clock.instant();
        List<String> eventIds = new CopyOnWriteArrayList<>();
        for (int i = 0; i < 6; i++) {
            String id = "evt-multi-" + UUID.randomUUID();
            eventIds.add(id);
            outboxEventRepository.save(new OutboxEventEntity(
                    id,
                    "BOOKING",
                    "bkg-" + i,
                    "BOOKING_CONFIRMED",
                    "travel.booking.events.v1",
                    "bkg-" + i,
                    "{\"eventId\":\"" + id + "\"}",
                    OutboxStatus.PENDING,
                    now.minusSeconds(1),
                    now.minusSeconds(1)
            ));
        }

        List<String> publishedPayloads = new CopyOnWriteArrayList<>();
        AtomicBoolean sawActiveTransaction = new AtomicBoolean(false);
        EventPublisherPort spyPublisher = (topic, key, payload) -> {
            if (TransactionSynchronizationManager.isActualTransactionActive()) {
                sawActiveTransaction.set(true);
            }
            publishedPayloads.add(payload);
        };

        OutboxRelay replica1 = new OutboxRelay(
                outboxEventRepository, spyPublisher, transactionTemplate, clock, "replica-1");
        OutboxRelay replica2 = new OutboxRelay(
                outboxEventRepository, spyPublisher, transactionTemplate, clock, "replica-2");

        CountDownLatch startGate = new CountDownLatch(1);
        CountDownLatch doneGate = new CountDownLatch(2);

        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            executor.submit(() -> {
                try {
                    startGate.await();
                    replica1.relayPendingEvents();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                } finally {
                    doneGate.countDown();
                }
            });
            executor.submit(() -> {
                try {
                    startGate.await();
                    replica2.relayPendingEvents();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                } finally {
                    doneGate.countDown();
                }
            });
            startGate.countDown();
            assertThat(doneGate.await(15, TimeUnit.SECONDS)).isTrue();
        }

        assertThat(sawActiveTransaction.get()).isFalse();
        for (String id : eventIds) {
            long matches = publishedPayloads.stream().filter(p -> p.contains(id)).count();
            assertThat(matches).isEqualTo(1);
            OutboxEventEntity saved = outboxEventRepository.findById(id).orElseThrow();
            assertThat(saved.getStatus()).isEqualTo(OutboxStatus.PUBLISHED);
            assertThat(saved.getClaimedBy()).isNull();
            assertThat(saved.getClaimedUntil()).isNull();
        }
    }
}
