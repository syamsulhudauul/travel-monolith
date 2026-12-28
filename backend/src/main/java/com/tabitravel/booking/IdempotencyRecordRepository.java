package com.tabitravel.booking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecordEntity, String> {

    Optional<IdempotencyRecordEntity> findByCallerIdAndOperationAndIdempotencyKey(
            String callerId,
            String operation,
            String idempotencyKey
    );
}
