package com.tabitravel.outbox;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OutboxEventRepository extends JpaRepository<OutboxEventEntity, String> {

    @Query("""
            SELECT o
              FROM OutboxEventEntity o
             WHERE o.status = :status
               AND (o.nextAttemptAt IS NULL OR o.nextAttemptAt <= :now)
             ORDER BY o.createdAt ASC
            """)
    List<OutboxEventEntity> findDueEvents(
            @Param("status") OutboxStatus status,
            @Param("now") Instant now
    );

    long countByStatus(OutboxStatus status);

    Optional<OutboxEventEntity> findFirstByStatusOrderByCreatedAtAsc(OutboxStatus status);

    List<OutboxEventEntity> findByAggregateIdOrderByCreatedAtAsc(String aggregateId);
}
