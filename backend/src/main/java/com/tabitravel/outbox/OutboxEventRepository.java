package com.tabitravel.outbox;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OutboxEventRepository extends JpaRepository<OutboxEventEntity, String> {

    @Query("""
            SELECT o.id
              FROM OutboxEventEntity o
             WHERE (o.status = com.tabitravel.outbox.OutboxStatus.PENDING
                    AND (o.nextAttemptAt IS NULL OR o.nextAttemptAt <= :now))
                OR (o.status = com.tabitravel.outbox.OutboxStatus.PROCESSING
                    AND o.claimedUntil < :now)
             ORDER BY o.createdAt ASC
            """)
    List<String> findClaimableEventIds(@Param("now") Instant now);

    @Modifying
    @Query("""
            UPDATE OutboxEventEntity o
               SET o.status = com.tabitravel.outbox.OutboxStatus.PROCESSING,
                   o.claimedBy = :instanceId,
                   o.claimedUntil = :leaseUntil
             WHERE o.id = :id
               AND ((o.status = com.tabitravel.outbox.OutboxStatus.PENDING
                     AND (o.nextAttemptAt IS NULL OR o.nextAttemptAt <= :now))
                 OR (o.status = com.tabitravel.outbox.OutboxStatus.PROCESSING
                     AND o.claimedUntil < :now))
            """)
    int claimEvent(
            @Param("id") String id,
            @Param("instanceId") String instanceId,
            @Param("leaseUntil") Instant leaseUntil,
            @Param("now") Instant now
    );

    @Modifying
    @Query("""
            UPDATE OutboxEventEntity o
               SET o.status = com.tabitravel.outbox.OutboxStatus.PUBLISHED,
                   o.publishedAt = :publishedAt,
                   o.lastError = NULL,
                   o.claimedBy = NULL,
                   o.claimedUntil = NULL
             WHERE o.id = :id
               AND o.claimedBy = :instanceId
            """)
    int markPublishedByClaimant(
            @Param("id") String id,
            @Param("instanceId") String instanceId,
            @Param("publishedAt") Instant publishedAt
    );

    long countByStatus(OutboxStatus status);

    @Modifying
    @Query("""
            UPDATE OutboxEventEntity o
               SET o.status = com.tabitravel.outbox.OutboxStatus.PENDING,
                   o.retryCount = 0,
                   o.nextAttemptAt = :now,
                   o.claimedBy = NULL,
                   o.claimedUntil = NULL
             WHERE o.status = com.tabitravel.outbox.OutboxStatus.FAILED
            """)
    int replayFailedEvents(@Param("now") Instant now);

    Optional<OutboxEventEntity> findFirstByStatusOrderByCreatedAtAsc(OutboxStatus status);

    List<OutboxEventEntity> findByAggregateIdOrderByCreatedAtAsc(String aggregateId);
}
